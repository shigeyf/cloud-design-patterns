import { describe, expect, it } from "vitest";
import { breakerModel, defaultBreakerSettings } from "./model";
import type { BreakerSettings } from "./model";

function run(count: number, overrides: Partial<BreakerSettings> = {}) {
  const settings = { ...defaultBreakerSettings, ...overrides };
  let state = breakerModel.initial(settings);
  return Array.from({ length: count }, () => {
    state = breakerModel.advance(state, settings);
    return state;
  });
}

describe("circuit breaker", () => {
  it("opens on the threshold, retries after cooldown, and closes after a successful probe", () => {
    const states = run(12);
    expect(states.slice(3).map(state => [state.attemptedPhase, state.protected.last])).toEqual([
      ["closed", "failure"], ["closed", "failure"], ["open", "blocked"], ["open", "blocked"],
      ["half-open", "failure"], ["open", "blocked"], ["open", "blocked"], ["half-open", "success"],
      ["closed", "success"],
    ]);
    expect(states[4].nextCircuit).toEqual({ phase: "open", remaining: 2 });
    expect(states[7].nextCircuit).toEqual({ phase: "open", remaining: 2 });
    expect(states[10].nextCircuit).toEqual({ phase: "closed", failures: 0 });
    expect(states[11].protected).toEqual({ last: "success", forwarded: 8, failed: 3, blocked: 4 });
    expect(states[11].direct).toEqual({ last: "success", forwarded: 12, failed: 5, blocked: 0 });
    for (const state of states) expect(state.protected.forwarded + state.protected.blocked).toBe(state.step);
  });

  it("does not open for an outage shorter than the threshold", () => {
    const states = run(9, { outage: 1, threshold: 2 });
    expect(states[3].nextCircuit).toEqual({ phase: "closed", failures: 1 });
    expect(states[4].nextCircuit).toEqual({ phase: "closed", failures: 0 });
    expect(states[8].protected).toEqual(states[8].direct);
  });

  it("allows exactly one modeled trial after a configurable cooldown", () => {
    const states = run(8, { outage: 1, threshold: 1, cooldown: 1 });
    expect(states.slice(3, 7).map(state => state.attemptedPhase)).toEqual(["closed", "open", "half-open", "closed"]);
    expect(states.slice(3, 7).map(state => state.protected.last)).toEqual(["failure", "blocked", "success", "success"]);
  });
});
