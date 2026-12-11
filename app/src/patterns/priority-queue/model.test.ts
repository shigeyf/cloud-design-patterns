import { describe, expect, it } from "vitest";
import {
  agingThreshold, arrivalsAt, averageWait, backlogSize, countByPriority, defaultPrioritySettings, longestWait,
  priorityModel, surgeLength, urgentArrivalStep,
} from "./model";
import type { PriorityConfig, PriorityScenario, PrioritySettings, PriorityState } from "./model";

function configOf(scenario: PriorityScenario, settings: Partial<PrioritySettings> = {}): PriorityConfig {
  return { scenario, settings: { ...defaultPrioritySettings, ...settings } };
}

function run(config: PriorityConfig, steps: number): PriorityState {
  let state = priorityModel.initial(config);
  for (let step = 0; step < steps; step += 1) state = priorityModel.advance(state, config);
  return state;
}

describe("priorityModel", () => {
  it("starts empty and sends the same arrivals to both lanes", () => {
    const config = configOf("backlog");
    const initial = priorityModel.initial(config);
    expect(initial.step).toBe(0);
    expect(initial.fifo.waiting).toHaveLength(0);
    const first = run(config, 1);
    expect(countByPriority(first.arrived)).toEqual({ high: 0, normal: backlogSize / 3, low: backlogSize * 2 / 3 });
    const { workers } = config.settings;
    expect(first.fifo.served).toHaveLength(workers);
    expect(first.prioritized.served).toHaveLength(workers);
    expect(first.fifo.waiting).toHaveLength(backlogSize - workers);
  });

  it("serves in arrival order without the pattern, so urgent work waits behind the backlog", () => {
    const config = configOf("backlog");
    const state = run(config, 20);
    expect(state.fifo.stats.high.completed).toBe(config.settings.urgent);
    expect(state.fifo.stats.high.maxWait).toBeGreaterThanOrEqual(4);
    expect(state.fifo.waiting).toHaveLength(0);
  });

  it("serves urgent work in the step it arrives, ahead of the backlog", () => {
    const state = run(configOf("backlog"), urgentArrivalStep);
    expect(state.prioritized.served.every(message => message.priority === "high")).toBe(true);
    expect(state.prioritized.stats.high.maxWait).toBe(0);
    expect(state.fifo.stats.high.completed).toBe(0);
  });

  it("makes urgent work wait only for capacity, never for lower priorities", () => {
    const state = run(configOf("backlog", { workers: 1, urgent: 3 }), 40);
    expect(state.prioritized.stats.high.maxWait).toBe(2);
    expect(state.fifo.stats.high.maxWait).toBeGreaterThan(state.prioritized.stats.high.maxWait);
  });

  it("starves low priority while high priority saturates the workers, and shows it before low is served", () => {
    const config = configOf("surge");
    const during = run(config, surgeLength);
    expect(during.prioritized.stats.low.completed).toBe(0);
    expect(during.prioritized.stats.normal.completed).toBe(0);
    expect(longestWait(during.prioritized, "low", surgeLength)).toBe(surgeLength - 1);
    expect(longestWait(during.fifo, "low", surgeLength)).toBeLessThan(longestWait(during.prioritized, "low", surgeLength));
    const after = run(config, 40);
    expect(after.prioritized.waiting).toHaveLength(0);
    expect(after.prioritized.stats.low.maxWait).toBeGreaterThan(after.fifo.stats.low.maxWait);
    expect(after.prioritized.stats.high.maxWait).toBe(0);
  });

  it("does not starve anyone when workers can absorb every arrival", () => {
    const state = run(configOf("surge", { workers: 5, urgent: 3 }), surgeLength);
    expect(state.prioritized.waiting).toHaveLength(0);
    expect(state.prioritized.stats.low.maxWait).toBe(0);
  });

  it("limits low-priority waits with aging at the cost of high-priority waits", () => {
    const surge = run(configOf("surge"), 40);
    const aging = run(configOf("aging"), 40);
    expect(aging.prioritized.stats.low.maxWait).toBeLessThan(surge.prioritized.stats.low.maxWait);
    expect(aging.prioritized.stats.high.maxWait).toBeGreaterThan(surge.prioritized.stats.high.maxWait);
    expect(aging.fifo).toEqual(surge.fifo);
  });

  it("applies the aging threshold only in the aging scenario", () => {
    expect(agingThreshold(configOf("surge", { aging: 3 }))).toBe(0);
    expect(agingThreshold(configOf("backlog", { aging: 3 }))).toBe(0);
    expect(agingThreshold(configOf("aging", { aging: 3 }))).toBe(3);
  });

  it("completes every message exactly once and stops arrivals after the surge", () => {
    const config = configOf("aging");
    expect(arrivalsAt(surgeLength + 1, config)).toEqual([]);
    const state = run(config, 40);
    const arrived = surgeLength * (config.settings.urgent + 2);
    for (const lane of [state.fifo, state.prioritized]) {
      const completed = Object.values(lane.stats).reduce((sum, { completed: count }) => sum + count, 0);
      expect(completed).toBe(arrived);
      expect(lane.waiting).toHaveLength(0);
    }
  });

  it("reports average waits only for classes that completed work", () => {
    const state = run(configOf("backlog"), 1);
    expect(averageWait(state.prioritized.stats.high)).toBeNull();
    expect(averageWait(state.prioritized.stats.normal)).not.toBeNull();
  });

  it("is deterministic and a reset returns to the same start", () => {
    const config = configOf("surge");
    expect(run(config, 12)).toEqual(run(config, 12));
    expect(priorityModel.initial(config)).toEqual(priorityModel.initial(config));
  });
});
