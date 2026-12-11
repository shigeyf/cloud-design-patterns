import { describe, expect, it } from "vitest";
import { cqrsModel, defaultCqrsConfig, scripts } from "./model";
import type { CqrsConfig, CqrsState, Scenario } from "./model";

function run(scenario: Scenario, overrides: Partial<CqrsConfig> = {}) {
  const config = { ...defaultCqrsConfig, scenario, ...overrides };
  const states: CqrsState[] = [];
  let state = cqrsModel.initial(config);
  while (!cqrsModel.isComplete?.(state)) {
    state = cqrsModel.advance(state, config);
    states.push(state);
  }
  return states;
}

const final = (scenario: Scenario, overrides: Partial<CqrsConfig> = {}) => run(scenario, overrides).at(-1)!;

describe("cqrs", () => {
  it("makes queries and commands compete on one model but not on separate models", () => {
    const { single, split } = final("readHeavy");
    expect(single.metrics.peakWaiting).toBe(4);
    expect(single.metrics.readWait).toBeGreaterThan(0);
    expect(split.metrics).toMatchObject({ peakWaiting: 0, readWait: 0, writeWait: 0 });
    expect(single.queue).toHaveLength(0);
  });

  it("stops queuing when the same capacity covers the combined demand", () => {
    expect(final("readHeavy", { capacity: 5 }).single.metrics.peakWaiting).toBe(0);
    expect(final("readHeavy", { capacity: 3 }).split.metrics.peakWaiting).toBeGreaterThan(0);
  });

  it("keeps queries flowing during a write burst while commands queue on the write side", () => {
    const states = run("writeBurst");
    expect(states[1].single.tick.doneReads).toBe(0);
    expect(states[1].split.tick.doneReads).toBe(2);
    expect(states[1].split.queue).toHaveLength(1);
    expect(states.at(-1)?.split.metrics.writeWait).toBe(1);
  });

  it("serves a query from the read model only after the projection lag has passed", () => {
    const states = run("readAfterWrite", { lag: 2 });
    expect(states.map(state => state.split.tick.staleReads)).toEqual([1, 1, 0, 1, 1, 0, 0]);
    expect(states[0].split).toMatchObject({ committed: 1, visible: 0 });
    expect(states[2].split).toMatchObject({ committed: 1, visible: 1 });
    expect(states.every(state => state.single.visible === state.single.committed)).toBe(true);
    expect(states.at(-1)?.single.metrics.stale).toBe(0);
  });

  it("reports how far the read model is behind as the lag grows", () => {
    const behind = [1, 2, 3, 4].map(lag => final("readHeavy", { lag }).split.metrics.behind);
    expect(behind).toEqual([1, 2, 3, 4]);
    expect(final("readAfterWrite", { lag: 1 }).split.metrics.stale).toBe(2);
  });

  it("leaves changes unprojected when the script ends before the lag passes", () => {
    const { split } = final("readAfterWrite", { lag: 4 });
    expect(split.pending).toHaveLength(1);
    expect(split.visible).toBeLessThan(split.committed);
    expect(final("readAfterWrite", { lag: 2 }).split.pending).toHaveLength(0);
  });

  it("serves every arrived request once and carries the total forward", () => {
    for (const scenario of Object.keys(scripts) as Scenario[]) {
      const states = run(scenario);
      const reads = scripts[scenario].reduce((sum, arrival) => sum + arrival.reads, 0);
      const writes = scripts[scenario].reduce((sum, arrival) => sum + arrival.writes, 0);
      expect(states).toHaveLength(scripts[scenario].length);
      expect(states.every(state => state.total === scripts[scenario].length)).toBe(true);
      for (const lane of [states.at(-1)!.single, states.at(-1)!.split]) {
        expect(lane.metrics.reads + lane.readQueue.length + lane.queue.filter(item => item.kind === "read").length).toBe(reads);
        expect(lane.metrics.writes + lane.queue.filter(item => item.kind === "write").length).toBe(writes);
      }
    }
  });

  it("is deterministic after reset and does not advance past the end", () => {
    const config = { ...defaultCqrsConfig, scenario: "writeBurst" as const };
    expect(run("writeBurst")).toEqual(run("writeBurst"));
    expect(cqrsModel.initial(config)).toEqual(cqrsModel.initial(config));
    const end = final("writeBurst");
    expect(cqrsModel.advance(end, config)).toBe(end);
  });
});
