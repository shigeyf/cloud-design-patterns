import { describe, expect, it } from "vitest";
import { convergenceStep, defaultGeodeConfig, endStep, faultStart, geodeModel, hasConflict, lastFaultStep, winner, writeStep } from "./model";
import type { GeodeConfig, GeodeState } from "./model";

function run(config: GeodeConfig, steps: number) {
  const states = [geodeModel.initial(config)];
  for (let index = 0; index < steps; index++) states.push(geodeModel.advance(states[index], config));
  return states;
}

const latencies = (state: GeodeState, lane: "single" | "geodes") => state[lane].users.map(user => user.latency);
const values = (state: GeodeState) => state.geodes.backends.map(backend => backend.value);

describe("geode", () => {
  it("starts with no traffic and one geode per configured region", () => {
    const initial = geodeModel.initial(defaultGeodeConfig);
    expect(initial.single.backends).toHaveLength(1);
    expect(initial.geodes.backends.map(backend => backend.region)).toEqual([0, 1, 2]);
    expect(initial.geodes).toMatchObject({ served: 0, failed: 0, history: [] });
  });

  it("serves each user from the nearest geode, so more geodes lower the latency", () => {
    const [, state] = run(defaultGeodeConfig, 1);
    expect(latencies(state, "single")).toEqual([1, 4, 7, 3]);
    expect(latencies(state, "geodes")).toEqual([1, 1, 1, 3]);
    expect(state.single.latency).toBe(3.75);
    expect(state.geodes.latency).toBe(1.5);
    const average = (geodes: number) => run({ ...defaultGeodeConfig, geodes }, 1)[1].geodes.latency;
    expect([average(2), average(3), average(4)]).toEqual([2.75, 1.5, 1]);
  });

  it("fails every request in the single region during an outage, but only until the router notices with geodes", () => {
    const states = run({ ...defaultGeodeConfig, scenario: "outage" }, 7);
    const failed = (lane: "single" | "geodes") => states.slice(1).map(state => state[lane].history.at(-1)?.failed);
    expect(failed("single")).toEqual([0, 0, 8, 8, 8, 0, 0]);
    expect(failed("geodes")).toEqual([0, 0, 4, 0, 0, 0, 0]);
    expect(latencies(states[4], "geodes")).toEqual([4, 1, 1, 5]);
    expect(states[4].geodes.backends[0]).toMatchObject({ down: true, requests: 0 });
  });

  it("keeps routing away from the recovered region for one more step, then returns", () => {
    const states = run({ ...defaultGeodeConfig, scenario: "outage", duration: 2 }, 7);
    expect(lastFaultStep({ ...defaultGeodeConfig, duration: 2 })).toBe(faultStart + 1);
    expect(states[5].faultActive).toBe(false);
    expect(latencies(states[5], "geodes")).toEqual([4, 1, 1, 5]);
    expect(latencies(states[6], "geodes")).toEqual([1, 1, 1, 3]);
  });

  it("leaves a two-geode setup able to absorb the outage through the remaining region", () => {
    const states = run({ ...defaultGeodeConfig, scenario: "outage", geodes: 2 }, 4);
    expect(latencies(states[4], "geodes")).toEqual([4, 1, 6, 5]);
    expect(states[4].geodes.backends.map(backend => backend.requests)).toEqual([0, 8]);
  });

  it("lets concurrent writes land on different geodes, so copies differ until replication completes", () => {
    const config = { ...defaultGeodeConfig, scenario: "writes" } as const;
    const states = run(config, endStep);
    expect(values(states[writeStep - 1])).toEqual(["initial", "initial", "initial"]);
    expect(values(states[writeStep])).toEqual(["initial", "eu", "asia"]);
    expect(states[writeStep].geodes.outOfSync).toBe(2);
    expect(hasConflict(states[writeStep].geodes)).toBe(true);
    expect(values(states[convergenceStep(config) - 1])).toEqual(["initial", "eu", "asia"]);
    expect(values(states[convergenceStep(config)])).toEqual(["eu", "eu", "eu"]);
    expect(states[convergenceStep(config)].geodes.outOfSync).toBe(0);
    expect(winner(states[endStep].geodes)).toBe("eu");
  });

  it("has no conflict when both writes reach the same geode, and never diverges in one region", () => {
    const states = run({ ...defaultGeodeConfig, scenario: "writes", geodes: 2 }, writeStep);
    expect(hasConflict(states[writeStep].geodes)).toBe(false);
    expect(values(states[writeStep])).toEqual(["initial", "eu"]);
    expect(states[writeStep].geodes.outOfSync).toBe(1);
    expect(states[writeStep].single.outOfSync).toBe(0);
    expect(states[writeStep].single.backends[0].value).toBe("eu");
  });

  it("converges later with a longer replication lag", () => {
    const states = run({ ...defaultGeodeConfig, scenario: "writes", lag: 3 }, 6);
    expect(states[5].geodes.outOfSync).toBe(2);
    expect(states[6].geodes.outOfSync).toBe(0);
  });

  it("injects neither an outage nor writes in the latency scenario, completes on time and replays identically", () => {
    const states = run(defaultGeodeConfig, endStep);
    expect(states.every(state => !state.faultActive && state.single.writes.length === 0 && state.single.failed === 0)).toBe(true);
    expect(geodeModel.isComplete?.(states[endStep - 1])).toBe(false);
    expect(geodeModel.isComplete?.(states[endStep])).toBe(true);
    expect(run(defaultGeodeConfig, endStep)).toEqual(states);
  });
});
