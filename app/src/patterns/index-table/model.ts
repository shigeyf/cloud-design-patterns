import type { StepModel } from "../../simulation/useSimulation";

export type Scenario = "lookup" | "growth" | "lag" | "skew";
export type IndexTableConfig = { scenario: Scenario; items: number; lag: number };
export const defaultIndexTableConfig: IndexTableConfig = { scenario: "lookup", items: 10, lag: 2 };

export const itemsPerUnit = 1000;
export const moveBatch = 5;
// Moving an item re-keys its index entry: one delete and one insert.
const indexWritesPerMove = 2;

export type Operation = "query" | "move" | "import";

export const scripts: Record<Scenario, readonly Operation[]> = {
  lookup: ["query", "query", "query", "query", "query"],
  growth: ["query", "import", "query", "query", "import", "query", "query"],
  lag: ["query", "move", "query", "query", "move", "query", "query", "query"],
  skew: ["query", "query", "query", "query"],
};

// Percentage of all items that match the queried non-key value.
export const matchPercent: Record<Scenario, number> = { lookup: 1, growth: 1, lag: 1, skew: 80 };

export type Outcome =
  | { kind: "query"; work: number; listed: number; actual: number; stale: boolean }
  | { kind: "write"; sourceWrites: number; indexWrites: number; deferred: boolean };

export type Totals = { readWork: number; writeWork: number; stale: number };
type Pending = { due: number; delta: number };

export type IndexTableState = {
  step: number;
  total: number;
  items: number;
  matches: number;
  indexMatches: number;
  pending: readonly Pending[];
  direct: Totals;
  guarded: Totals;
  last: { operation: Operation; direct: Outcome; guarded: Outcome; applied: number | null } | null;
};

const emptyTotals = (): Totals => ({ readWork: 0, writeWork: 0, stale: 0 });

type Traffic = { route: "index" | "data" | "maintenance"; returning?: boolean; stage: number; stale?: boolean };

// Each stage represents one leg, not a row count. Maintenance follows the operation.
export function indexTraffic(state: IndexTableState, lane: "direct" | "guarded"): Traffic[] {
  const last = state.last;
  if (!last) return [];
  const outcome = last[lane];
  const traffic: Traffic[] = [];
  let stage = 0;
  if (lane === "guarded" && outcome.kind === "query") {
    traffic.push({ route: "index", stage: stage++ });
    traffic.push({ route: "index", returning: true, stage: stage++, stale: outcome.stale });
  }
  if (outcome.kind === "write" || lane === "direct" || outcome.listed > 0) {
    traffic.push({ route: "data", stage: stage++ });
    traffic.push({ route: "data", returning: true, stage: stage++, stale: outcome.kind === "query" && outcome.stale });
  }
  if (lane === "guarded" && ((outcome.kind === "write" && !outcome.deferred && outcome.indexWrites > 0) || last.applied !== null)) {
    traffic.push({ route: "maintenance", stage });
  }
  return traffic;
}

export const indexTableModel: StepModel<IndexTableConfig, IndexTableState> = {
  initial: ({ scenario, items }) => {
    const count = items * itemsPerUnit;
    const matches = (count * matchPercent[scenario]) / 100;
    return {
      step: 0, total: scripts[scenario].length, items: count, matches, indexMatches: matches, pending: [],
      direct: emptyTotals(), guarded: emptyTotals(), last: null,
    };
  },
  isComplete: state => state.step >= state.total,
  advance(previous, { scenario, items: unit, lag }) {
    const operation = scripts[scenario][previous.step];
    if (!operation) return previous;
    const step = previous.step + 1;
    let { items, matches, indexMatches } = previous;
    let pending = previous.pending;
    let direct = previous.direct;
    let guarded = previous.guarded;
    let outcomes: { direct: Outcome; guarded: Outcome };

    if (operation === "query") {
      const stale = indexMatches !== matches;
      // The index lookup reads each listed entry, then fetches that item by its primary key.
      const work = indexMatches * 2;
      outcomes = {
        direct: { kind: "query", work: items, listed: matches, actual: matches, stale: false },
        guarded: { kind: "query", work, listed: indexMatches, actual: matches, stale },
      };
      direct = { ...direct, readWork: direct.readWork + items };
      guarded = { ...guarded, readWork: guarded.readWork + work, stale: guarded.stale + Number(stale) };
    } else if (operation === "move") {
      matches += moveBatch;
      const indexWrites = moveBatch * indexWritesPerMove;
      if (lag === 0) indexMatches += moveBatch;
      else pending = [...pending, { due: step + lag, delta: moveBatch }];
      outcomes = {
        direct: { kind: "write", sourceWrites: moveBatch, indexWrites: 0, deferred: false },
        guarded: { kind: "write", sourceWrites: moveBatch, indexWrites, deferred: lag > 0 },
      };
      direct = { ...direct, writeWork: direct.writeWork + moveBatch };
      guarded = { ...guarded, writeWork: guarded.writeWork + moveBatch + indexWrites };
    } else {
      const added = (unit * itemsPerUnit) / 2;
      const addedMatches = (added * matchPercent[scenario]) / 100;
      items += added;
      matches += addedMatches;
      indexMatches += addedMatches;
      outcomes = {
        direct: { kind: "write", sourceWrites: added, indexWrites: 0, deferred: false },
        guarded: { kind: "write", sourceWrites: added, indexWrites: added, deferred: false },
      };
      direct = { ...direct, writeWork: direct.writeWork + added };
      guarded = { ...guarded, writeWork: guarded.writeWork + added * 2 };
    }

    // The index maintainer applies due updates after the step's operation, so a read in the same step still misses them.
    const due = pending.filter(update => update.due <= step);
    const applied = due.length > 0 ? due.reduce((sum, update) => sum + update.delta, 0) : null;
    if (applied !== null) {
      indexMatches += applied;
      pending = pending.filter(update => update.due > step);
    }

    return {
      step, total: previous.total, items, matches, indexMatches, pending, direct, guarded,
      last: { operation, ...outcomes, applied },
    };
  },
};
