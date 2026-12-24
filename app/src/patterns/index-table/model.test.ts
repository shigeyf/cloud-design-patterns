import { describe, expect, it } from "vitest";
import { defaultIndexTableConfig, indexTableModel, indexTraffic, scripts } from "./model";
import type { IndexTableConfig, IndexTableState, Scenario } from "./model";

function run(scenario: Scenario, overrides: Partial<IndexTableConfig> = {}) {
  const config = { ...defaultIndexTableConfig, scenario, ...overrides };
  const states: IndexTableState[] = [];
  let state = indexTableModel.initial(config);
  while (!indexTableModel.isComplete?.(state)) {
    state = indexTableModel.advance(state, config);
    states.push(state);
  }
  return states;
}

const staleFlags = (states: readonly IndexTableState[]) =>
  states.map(state => state.last?.guarded.kind === "query" && state.last.guarded.stale);

describe("index-table", () => {
  it("routes reads through the index only in the indexed lane, with responses and stale outcomes", () => {
    const initial = indexTableModel.initial(defaultIndexTableConfig);
    expect(indexTraffic(initial, "guarded")).toEqual([]);
    const states = run("lag", { lag: 2 });
    expect(indexTraffic(states[0], "direct").map(({ route, returning }) => [route, !!returning]))
      .toEqual([["data", false], ["data", true]]);
    expect(indexTraffic(states[2], "guarded")).toEqual([
      { route: "index", stage: 0 },
      { route: "index", returning: true, stage: 1, stale: true },
      { route: "data", stage: 2 },
      { route: "data", returning: true, stage: 3, stale: true },
    ]);
  });

  it("only sends index maintenance immediately or when a deferred update is applied", () => {
    const delayed = run("lag", { lag: 2 });
    expect(indexTraffic(delayed[1], "guarded").map(t => t.route)).toEqual(["data", "data"]);
    expect(indexTraffic(delayed[3], "guarded").at(-1)).toEqual({ route: "maintenance", stage: 4 });
    expect(indexTraffic(delayed[3], "direct").every(t => t.route === "data")).toBe(true);
    expect(indexTraffic(run("lag", { lag: 0 })[1], "guarded").at(-1)).toEqual({ route: "maintenance", stage: 2 });
    expect(indexTraffic(run("growth")[1], "guarded").at(-1)).toEqual({ route: "maintenance", stage: 2 });
  });

  it("scans every item without the index but reads only matching entries and items with it", () => {
    const last = run("lookup").at(-1);
    expect(last?.direct).toEqual({ readWork: 5 * 10_000, writeWork: 0, stale: 0 });
    expect(last?.guarded).toEqual({ readWork: 5 * 2 * 100, writeWork: 0, stale: 0 });
    expect(run("lookup", { items: 40 }).at(-1)?.direct.readWork).toBe(5 * 40_000);
    expect(run("lookup", { items: 40 }).at(-1)?.guarded.readWork).toBe(5 * 2 * 400);
  });

  it("grows the scan with the data while the indexed lookup grows only with the matches, and pays more on writes", () => {
    const states = run("growth");
    const work = (lane: "direct" | "guarded") => states.flatMap(state => state.last?.[lane].kind === "query" ? [state.last[lane].work] : []);
    expect(work("direct")).toEqual([10_000, 15_000, 15_000, 20_000, 20_000]);
    expect(work("guarded")).toEqual([200, 300, 300, 400, 400]);
    expect(states.at(-1)?.direct.writeWork).toBe(10_000);
    expect(states.at(-1)?.guarded.writeWork).toBe(20_000);
    expect(states.at(-1)?.guarded.stale).toBe(0);
  });

  it("omits a moved item from the index until the maintenance update is applied", () => {
    const states = run("lag", { lag: 2 });
    expect(staleFlags(states)).toEqual([false, false, true, true, false, true, true, false]);
    expect(states[2].last?.guarded).toMatchObject({ kind: "query", listed: 100, actual: 105, stale: true });
    expect(states[2].last?.direct).toMatchObject({ kind: "query", listed: 105, actual: 105 });
    expect(states[3].last?.applied).toBe(5);
    expect(states.at(-1)?.indexMatches).toBe(110);
    expect(states.at(-1)?.pending).toEqual([]);
    expect(states.at(-1)?.guarded.stale).toBe(4);
    expect(states.at(-1)?.direct.stale).toBe(0);
  });

  it("keeps the index in step with the source when updates are not delayed", () => {
    const states = run("lag", { lag: 0 });
    expect(states.at(-1)?.guarded.stale).toBe(0);
    expect(states[1].last?.guarded).toMatchObject({ kind: "write", deferred: false, indexWrites: 10 });
    expect(run("lag", { lag: 1 }).at(-1)?.guarded.stale).toBe(2);
  });

  it("makes the index cost more than a scan when the queried value matches most items", () => {
    const last = run("skew").at(-1);
    expect(last?.direct.readWork).toBe(4 * 10_000);
    expect(last?.guarded.readWork).toBe(4 * 2 * 8_000);
  });

  it("is deterministic after reset, carries the total and stops at the end of the script", () => {
    for (const scenario of Object.keys(scripts) as Scenario[]) {
      const config = { ...defaultIndexTableConfig, scenario };
      const states = run(scenario);
      expect(states).toHaveLength(scripts[scenario].length);
      expect(states).toEqual(run(scenario));
      expect(states.every(state => state.total === scripts[scenario].length)).toBe(true);
      expect(indexTableModel.initial(config)).toEqual(indexTableModel.initial(config));
      const done = states.at(-1);
      expect(done && indexTableModel.advance(done, config)).toBe(done);
    }
  });
});
