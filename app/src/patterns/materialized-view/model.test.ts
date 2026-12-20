import { describe, expect, it } from "vitest";
import { defaultMaterializedViewConfig, materializedViewModel, scripts, totalWork, viewReadRows } from "./model";
import type { MaterializedViewConfig, MaterializedViewState, Scenario } from "./model";

function run(scenario: Scenario, overrides: Partial<MaterializedViewConfig> = {}) {
  const config = { ...defaultMaterializedViewConfig, scenario, ...overrides };
  const states: MaterializedViewState[] = [];
  let state = materializedViewModel.initial(config);
  while (!materializedViewModel.isComplete?.(state)) {
    state = materializedViewModel.advance(state, config);
    states.push(state);
  }
  return states;
}

const staleFlags = (states: readonly MaterializedViewState[]) =>
  states.map(state => state.last?.guarded.kind === "query" && state.last.guarded.stale);

describe("materialized-view", () => {
  it("scans every source row per query without the view but reads one prepared row with it", () => {
    const last = run("reads").at(-1);
    expect(last?.direct).toEqual({ queryWork: 6 * 10_000, refreshWork: 0, stale: 0 });
    expect(last?.guarded).toEqual({ queryWork: 6 * viewReadRows, refreshWork: 0, stale: 0 });
    expect(run("reads", { sourceRows: 40 }).at(-1)?.direct.queryWork).toBe(6 * 40_000);
    expect(run("reads", { sourceRows: 40 }).at(-1)?.guarded.queryWork).toBe(6 * viewReadRows);
  });

  it("serves the old view until a refresh that runs after the read", () => {
    const states = run("updates");
    expect(staleFlags(states)).toEqual([false, false, true, false, false, true, false, false]);
    expect(states[2].last).toMatchObject({ guarded: { version: 0, stale: true }, direct: { version: 1 }, refreshedRows: 10_000 });
    expect(states[3].last?.guarded).toMatchObject({ version: 1, stale: false });
    expect(states.at(-1)?.guarded).toEqual({ queryWork: 6, refreshWork: 20_000, stale: 2 });
    expect(states.at(-1)?.direct.stale).toBe(0);
  });

  it("removes staleness when the refresh interval is one step and never refreshes without a change", () => {
    const fresh = run("updates", { refreshEvery: 1 });
    expect(fresh.at(-1)?.guarded.stale).toBe(0);
    expect(fresh[1].last?.refreshedRows).toBe(10_000);
    expect(run("reads").every(state => state.last?.refreshedRows === null)).toBe(true);
    expect(run("updates", { refreshEvery: 6 }).at(-1)?.guarded.refreshWork).toBe(10_000);
  });

  it("makes the query cost grow with the source while the view read stays flat", () => {
    const states = run("growth");
    const work = (lane: "direct" | "guarded") => states.flatMap(state => state.last?.[lane].kind === "query" ? [state.last[lane].work] : []);
    expect(work("direct")).toEqual([10_000, 15_000, 15_000, 20_000, 20_000, 20_000, 20_000]);
    expect(new Set(work("guarded"))).toEqual(new Set([viewReadRows]));
    expect(states.at(-1)?.rows).toBe(20_000);
    const last = states.at(-1);
    expect(last && totalWork(last.direct)).toBe(120_000);
    expect(last && totalWork(last.guarded)).toBe(35_007);
  });

  it("costs more than querying directly when writes dominate and the view refreshes every step", () => {
    const frequent = run("writes", { refreshEvery: 1 }).at(-1);
    const lazy = run("writes", { refreshEvery: 3 }).at(-1);
    expect(frequent && totalWork(frequent.direct)).toBe(30_000);
    expect(frequent?.guarded).toEqual({ queryWork: 3, refreshWork: 50_000, stale: 0 });
    expect(lazy?.guarded).toEqual({ queryWork: 3, refreshWork: 20_000, stale: 3 });
  });

  it("is deterministic after reset, carries the total and stops at the end of the script", () => {
    for (const scenario of Object.keys(scripts) as Scenario[]) {
      const config = { ...defaultMaterializedViewConfig, scenario };
      const states = run(scenario);
      expect(states).toHaveLength(scripts[scenario].length);
      expect(states).toEqual(run(scenario));
      expect(states.every(state => state.total === scripts[scenario].length)).toBe(true);
      expect(materializedViewModel.initial(config)).toEqual(materializedViewModel.initial(config));
      const done = states.at(-1);
      expect(done && materializedViewModel.advance(done, config)).toBe(done);
    }
  });
});
