import { describe, expect, it } from "vitest";
import { averageUtilization, baseline, consolidationModel, defaultConsolidationConfig, lastSpikeStep } from "./model";
import type { ConsolidationConfig, ConsolidationState } from "./model";

function run(config: ConsolidationConfig, steps: number) {
  const states: ConsolidationState[] = [consolidationModel.initial(config)];
  for (let index = 0; index < steps; index++) states.push(consolidationModel.advance(states[index], config));
  return states;
}

const config = (overrides: Partial<ConsolidationConfig>) => ({ ...defaultConsolidationConfig, ...overrides });

describe("compute resource consolidation", () => {
  it("starts with idle tasks, one host per task without the pattern and one shared host with it", () => {
    const initial = consolidationModel.initial(defaultConsolidationConfig);
    expect(initial.separate.hosts).toBe(4);
    expect(initial.shared.hosts).toBe(1);
    expect(initial.shared.hostLoad).toEqual([4 * baseline]);
    expect(initial.separate.tasks.every(task => task.demand === baseline && task.served === baseline)).toBe(true);
  });

  it("absorbs staggered peaks on the shared host and wins on utilization", () => {
    const states = run(defaultConsolidationConfig, lastSpikeStep(defaultConsolidationConfig) + 2);
    const last = states.at(-1)!;
    expect(last.shared.unserved).toBe(0);
    expect(last.separate.unserved).toBe(0);
    expect(states[2].shared.hostLoad).toEqual([90]);
    expect(states[2].shared.tasks.map(task => task.spiking)).toEqual([true, false, false, false]);
    expect(states[4].shared.tasks.map(task => task.spiking)).toEqual([false, true, false, false]);
    expect(averageUtilization(last.shared)).toBeGreaterThan(averageUtilization(last.separate) * 2);
  });

  it("overloads the shared host when every task peaks together, while dedicated hosts cope", () => {
    const states = run(config({ scenario: "simultaneous" }), 3);
    expect(states[2].shared.tasks.map(task => task.served)).toEqual([25, 25, 25, 25]);
    expect(states[2].shared.unserved).toBe(140);
    expect(states[2].separate.unserved).toBe(0);
    expect(states[1].shared.unserved).toBe(0);
  });

  it("lets one hot task starve its neighbours on the shared host but not on its own host", () => {
    const states = run(config({ scenario: "hot" }), 2);
    expect(states[2].shared.tasks.map(task => task.served)).toEqual([79, 7, 7, 7]);
    expect(states[2].shared.tasks.reduce((sum, task) => sum + task.served, 0)).toBe(100);
    expect(states[2].separate.tasks.map(task => task.served)).toEqual([100, 10, 10, 10]);
    expect(states[2].separate.tasks.slice(1).every(task => task.served === task.demand)).toBe(true);
  });

  it("contains the hot task with a fair-share limit so only the hot task goes without", () => {
    const states = run(config({ scenario: "hotLimited" }), 2);
    expect(states[2].shared.tasks.map(task => task.served)).toEqual([70, 10, 10, 10]);
    expect(states[2].shared.unserved).toBe(40);
    expect(states[2].shared.tasks.slice(1).every(task => task.served === task.demand)).toBe(true);
  });

  it("scales the number of dedicated hosts with the number of tasks and respects the capacity setting", () => {
    const states = run(config({ tasks: 2, capacity: 50, spike: 100, scenario: "simultaneous" }), 2);
    expect(states[2].separate.hosts).toBe(2);
    expect(states[2].separate.tasks.map(task => task.served)).toEqual([50, 50]);
    expect(states[2].shared.hostLoad).toEqual([50]);
  });

  it("never serves more than the capacity of a host", () => {
    for (const scenario of ["simultaneous", "hot", "hotLimited"] as const) {
      const states = run(config({ scenario, spike: 150, capacity: 60 }), 7);
      for (const state of states) {
        expect(state.shared.hostLoad[0]).toBeLessThanOrEqual(60);
        expect(Math.max(...state.separate.hostLoad)).toBeLessThanOrEqual(60);
      }
    }
  });

  it("completes two steps after the last spike and replays identically", () => {
    const hot = config({ scenario: "hot" });
    const states = run(hot, 8);
    expect(lastSpikeStep(hot)).toBe(5);
    expect(consolidationModel.isComplete?.(states[6])).toBe(false);
    expect(consolidationModel.isComplete?.(states[7])).toBe(true);
    expect(run(hot, 8)).toEqual(states);
  });
});
