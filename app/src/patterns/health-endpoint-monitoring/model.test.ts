import { describe, expect, it } from "vitest";
import { defaultHealthConfig, faultStart, healthModel, lastFaultStep, requestsPerStep } from "./model";
import type { HealthConfig, HealthState } from "./model";

function run(config: HealthConfig, steps: number) {
  const states = [healthModel.initial(config)];
  for (let index = 0; index < steps; index++) states.push(healthModel.advance(states[index], config));
  return states;
}

const errors = (states: readonly HealthState[], lane: "ping" | "deep") => states.slice(1).map(state => state[lane].errorsPerStep.at(-1));

describe("health endpoint monitoring", () => {
  it("starts with every instance in rotation and no errors", () => {
    const initial = healthModel.initial(defaultHealthConfig);
    for (const lane of [initial.ping, initial.deep]) {
      expect(lane.instances.every(instance => instance.inRotation && !instance.failing)).toBe(true);
      expect(lane).toMatchObject({ served: 0, errors: 0, errorsPerStep: [] });
    }
  });

  it("keeps routing to a broken dependency with a liveness-only probe but stops after the deep probe fails", () => {
    const states = run(defaultHealthConfig, 9);
    expect(errors(states, "ping")).toEqual([0, 2, 2, 2, 2, 2, 2, 0, 0]);
    expect(errors(states, "deep")).toEqual([0, 2, 2, 0, 0, 0, 0, 0, 0]);
    expect(states[3].ping.instances[1]).toMatchObject({ probe: "200", inRotation: true });
    expect(states[3].deep.instances[1]).toMatchObject({ probe: "503", inRotation: false, failedProbes: 2 });
  });

  it("sends all requests to the remaining instance while one is excluded, then restores it after a passing probe", () => {
    const states = run(defaultHealthConfig, 10);
    expect(states[4].deep.instances.map(instance => instance.routed)).toEqual([requestsPerStep, 0]);
    expect(states[8].deep.instances.map(instance => [instance.probe, instance.inRotation])).toEqual([["200", true], ["200", true]]);
    expect(states[9].deep.instances.map(instance => instance.routed)).toEqual([2, 2]);
    expect(states[9].deep.served).toBe(states[9].ping.served + 8);
  });

  it("delays exclusion by one probe for each extra failure the threshold requires", () => {
    const states = run({ ...defaultHealthConfig, threshold: 3 }, 6);
    expect(errors(states, "deep")).toEqual([0, 2, 2, 2, 0, 0]);
  });

  it("detects a crashed process with either probe", () => {
    const states = run({ ...defaultHealthConfig, scenario: "crash" }, 9);
    expect(states[3].ping.instances[1]).toMatchObject({ probe: "timeout", inRotation: false });
    expect(errors(states, "ping")).toEqual(errors(states, "deep"));
  });

  it("never excludes every instance when a shared dependency fails", () => {
    const states = run({ ...defaultHealthConfig, scenario: "shared" }, 9);
    expect(errors(states, "deep")).toEqual([0, 4, 4, 4, 4, 4, 4, 0, 0]);
    expect(states[5].deep.instances.map(instance => [instance.probe, instance.inRotation])).toEqual([["503", true], ["503", true]]);
  });

  it("completes two steps after the fault ends and replays identically", () => {
    const config = { ...defaultHealthConfig, duration: 3 };
    const states = run(config, 8);
    expect(lastFaultStep(config)).toBe(faultStart + 2);
    expect(healthModel.isComplete?.(states[5])).toBe(false);
    expect(healthModel.isComplete?.(states[6])).toBe(true);
    expect(run(config, 8)).toEqual(states);
  });
});
