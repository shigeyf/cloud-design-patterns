import type { StepModel } from "../../simulation/useSimulation";

export type Key = "A" | "B";
export type Scenario = "popular" | "invalidate" | "stale" | "restart";
export type CacheAsideConfig = { scenario: Scenario; ttl: number };
export const defaultCacheAsideConfig: CacheAsideConfig = { scenario: "popular", ttl: 4 };

export type Operation =
  | { kind: "read"; key: Key }
  | { kind: "update"; key: Key; invalidate: boolean }
  | { kind: "restart" };

const read = (key: Key): Operation => ({ kind: "read", key });
const update = (invalidate: boolean): Operation => ({ kind: "update", key: "A", invalidate });

export const scripts: Record<Scenario, readonly Operation[]> = {
  popular: [read("A"), read("A"), read("A"), read("B"), read("A"), read("B"), read("A"), read("A")],
  invalidate: [read("A"), read("A"), update(true), read("A"), read("A"), read("A")],
  stale: [read("A"), read("A"), update(false), read("A"), read("A"), read("A")],
  restart: [read("A"), read("A"), read("B"), { kind: "restart" }, read("A"), read("B"), read("A")],
};

export type Outcome =
  | { kind: "read"; key: Key; version: number; source: "cache" | "db"; stale: boolean }
  | { kind: "update"; key: Key; version: number; invalidated: boolean }
  | { kind: "restart"; dropped: number };

export type Totals = { dbReads: number; hits: number; stale: number };
type CacheEntry = { version: number; storedAt: number };
export type Cache = Partial<Record<Key, CacheEntry>>;

export type CacheAsideState = {
  step: number;
  total: number;
  db: Record<Key, number>;
  cache: Cache;
  direct: Totals;
  guarded: Totals;
  last: { operation: Operation; direct: Outcome; guarded: Outcome } | null;
};

const emptyTotals = (): Totals => ({ dbReads: 0, hits: 0, stale: 0 });

export const isFresh = (entry: CacheEntry, step: number, ttl: number) => step - entry.storedAt < ttl;

function count(totals: Totals, outcome: Outcome): Totals {
  if (outcome.kind !== "read") return totals;
  return {
    dbReads: totals.dbReads + Number(outcome.source === "db"),
    hits: totals.hits + Number(outcome.source === "cache"),
    stale: totals.stale + Number(outcome.stale),
  };
}

export const cacheAsideModel: StepModel<CacheAsideConfig, CacheAsideState> = {
  initial: ({ scenario }) => ({
    step: 0, total: scripts[scenario].length, db: { A: 1, B: 1 }, cache: {},
    direct: emptyTotals(), guarded: emptyTotals(), last: null,
  }),
  isComplete: state => state.step >= state.total,
  advance(previous, { scenario, ttl }) {
    const script = scripts[scenario];
    const step = previous.step + 1;
    const operation = script[previous.step];
    if (!operation) return previous;
    const db = { ...previous.db };
    let cache = { ...previous.cache };
    let direct: Outcome;
    let guarded: Outcome;

    if (operation.kind === "read") {
      const { key } = operation;
      direct = { kind: "read", key, version: db[key], source: "db", stale: false };
      const entry = cache[key];
      if (entry && isFresh(entry, step, ttl)) {
        guarded = { kind: "read", key, version: entry.version, source: "cache", stale: entry.version !== db[key] };
      } else {
        cache = { ...cache, [key]: { version: db[key], storedAt: step } };
        guarded = { kind: "read", key, version: db[key], source: "db", stale: false };
      }
    } else if (operation.kind === "update") {
      const { key, invalidate } = operation;
      db[key] += 1;
      if (invalidate) delete cache[key];
      direct = { kind: "update", key, version: db[key], invalidated: false };
      guarded = { kind: "update", key, version: db[key], invalidated: invalidate };
    } else {
      direct = { kind: "restart", dropped: 0 };
      guarded = { kind: "restart", dropped: Object.keys(cache).length };
      cache = {};
    }

    return {
      step, total: previous.total, db, cache,
      direct: count(previous.direct, direct),
      guarded: count(previous.guarded, guarded),
      last: { operation, direct, guarded },
    };
  },
};
