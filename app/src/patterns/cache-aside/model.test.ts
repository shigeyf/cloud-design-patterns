import { describe, expect, it } from "vitest";
import { cacheAsideModel, defaultCacheAsideConfig, scripts } from "./model";
import type { CacheAsideConfig, CacheAsideState, Scenario } from "./model";

function run(scenario: Scenario, overrides: Partial<CacheAsideConfig> = {}) {
  const config = { ...defaultCacheAsideConfig, scenario, ...overrides };
  const states: CacheAsideState[] = [];
  let state = cacheAsideModel.initial(config);
  while (!cacheAsideModel.isComplete?.(state)) {
    state = cacheAsideModel.advance(state, config);
    states.push(state);
  }
  return states;
}

const sources = (states: readonly CacheAsideState[]) =>
  states.map(state => state.last?.guarded.kind === "read" ? state.last.guarded.source : state.last?.guarded.kind);

describe("cache-aside", () => {
  it("reads the database once per cache miss and serves later reads from the cache", () => {
    const states = run("popular");
    expect(sources(states)).toEqual(["db", "cache", "cache", "db", "db", "cache", "cache", "cache"]);
    const last = states.at(-1);
    expect(last?.direct).toEqual({ dbReads: 8, hits: 0, stale: 0 });
    expect(last?.guarded).toEqual({ dbReads: 3, hits: 5, stale: 0 });
  });

  it("expires an entry exactly when its age reaches the TTL", () => {
    expect(sources(run("popular", { ttl: 4 })).at(4)).toBe("db");
    expect(sources(run("popular", { ttl: 5 })).at(4)).toBe("cache");
    expect(run("popular", { ttl: 1 }).at(-1)?.guarded.hits).toBe(0);
  });

  it("invalidates on update so the next read refills with the new version", () => {
    const states = run("invalidate");
    expect(sources(states)).toEqual(["db", "cache", "update", "db", "cache", "cache"]);
    expect(states.at(-1)?.guarded.stale).toBe(0);
    expect(states[3].last?.guarded).toMatchObject({ version: 2, source: "db" });
  });

  it("serves stale data until the TTL expires when the update does not invalidate", () => {
    const states = run("stale");
    expect(states.map(state => state.last?.guarded.kind === "read" && state.last.guarded.stale)).toEqual([false, false, false, true, false, false]);
    expect(states[3].last?.guarded).toMatchObject({ version: 1, source: "cache" });
    expect(states[4].last?.guarded).toMatchObject({ version: 2, source: "db" });
    expect(states.at(-1)?.guarded.stale).toBe(1);
    expect(states.at(-1)?.direct.stale).toBe(0);
  });

  it("falls back to the database after the cache is lost and refills it", () => {
    const states = run("restart");
    expect(states[3].last?.guarded).toEqual({ kind: "restart", dropped: 2 });
    expect(sources(states)).toEqual(["db", "cache", "db", "restart", "db", "db", "cache"]);
    expect(states.every(state => state.last?.guarded.kind !== "read" || state.last.guarded.version === state.db[state.last.guarded.key])).toBe(true);
  });

  it("is deterministic after reset and stops at the end of the script", () => {
    for (const scenario of Object.keys(scripts) as Scenario[]) {
      const config = { ...defaultCacheAsideConfig, scenario };
      expect(run(scenario)).toHaveLength(scripts[scenario].length);
      expect(run(scenario)).toEqual(run(scenario));
      expect(cacheAsideModel.initial(config)).toEqual(cacheAsideModel.initial(config));
    }
  });
});
