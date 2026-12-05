import { describe, expect, it } from "vitest";
import { breakerCopy, breakerRecovery } from "./copy";
import { breakerModel, circuitDuringPlayback, cooldownRemaining, defaultBreakerSettings } from "./model";
import type { BreakerSettings } from "./model";

function run(count: number, overrides: Partial<BreakerSettings> & { retry?: boolean } = {}) {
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
    expect(states.slice(7, 11).map(state => state.blockedAfterRecovery)).toEqual([0, 1, 2, 2]);
    expect(states[11].direct.failed - states[11].protected.failed).toBe(2);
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

  it("counts down to zero and resets after a failed probe, regardless of API recovery", () => {
    const remaining = run(12).map(state => cooldownRemaining(state.nextCircuit));
    expect(remaining.slice(3)).toEqual([null, 2, 1, 0, 2, 1, 0, null, null]);
  });

  it("shows when the next probe will happen and when normal calls resume", () => {
    const states = run(9, { threshold: 1, cooldown: 3, outage: 1 });
    const recovery = states.slice(3, 8).map(state => breakerRecovery(state, breakerCopy.en));
    expect(recovery[0]).toMatch(/Blocking for 3 more.*step 8/);
    expect(recovery[1]).toMatch(/Blocking for 2 more.*step 8/);
    expect(recovery[2]).toMatch(/Blocking for 1 more.*step 8/);
    expect(recovery[3]).toMatch(/next step \(8\).*half-open/);
    expect(recovery[4]).toMatch(/confirmed recovery.*step 9/);
  });

  it("blocks a retry when the initial failure trips the breaker without advancing cooldown", () => {
    const states = run(8, { retry: true, threshold: 1, cooldown: 2, outage: 2 });
    const [tripped, firstBlocked, secondBlocked, probe, closed] = states.slice(3);

    expect(tripped.attempts).toEqual({ direct: ["failure", "failure"], protected: ["failure", "blocked"] });
    expect(tripped.nextCircuit).toEqual({ phase: "open", remaining: 2 });
    expect([tripped, firstBlocked, secondBlocked, probe].map(state => cooldownRemaining(state.nextCircuit))).toEqual([2, 1, 0, null]);
    expect(firstBlocked.attempts).toEqual({ direct: ["failure", "failure"], protected: ["blocked"] });
    expect(secondBlocked.attempts.protected).toEqual(["blocked"]);
    expect(probe.attemptedPhase).toBe("half-open");
    expect(probe.attempts.protected).toEqual(["success"]);
    expect(closed.attemptedPhase).toBe("closed");
    expect(closed.direct.forwarded).toBe(10);
    expect(closed.protected.forwarded).toBe(6);
  });

  it("counts a forwarded retry toward the threshold and does not forward a second half-open probe", () => {
    const states = run(8, { retry: true, threshold: 2, cooldown: 1 });
    const [tripped, , probeFailure] = states.slice(3);

    expect(tripped.attempts.protected).toEqual(["failure", "failure"]);
    expect(tripped.nextCircuit.phase).toBe("open");
    expect(probeFailure.attemptedPhase).toBe("half-open");
    expect(probeFailure.attempts.protected).toEqual(["failure", "blocked"]);
    expect(probeFailure.nextCircuit).toEqual({ phase: "open", remaining: 1 });
  });

  it("shows each failure only after its response, including a retry that trips the breaker", () => {
    const [beforeOutage, tripped] = run(4, { retry: true }).slice(2);
    const { nextCircuit, attempts } = tripped;
    const visible = [0, 1, 2].map(completed =>
      circuitDuringPlayback(beforeOutage.nextCircuit, nextCircuit, attempts.protected.slice(0, completed)));

    expect(visible).toEqual([
      { phase: "closed", failures: 0 }, { phase: "closed", failures: 1 }, { phase: "closed", failures: 2 },
    ]);
    expect(nextCircuit).toEqual({ phase: "open", remaining: 2 });
  });

  it("shows expired cooldown as open until the next step's probe, then waits for its result", () => {
    const states = run(11);
    const [firstBlocked, lastBlocked, probe] = states.slice(8);
    expect(circuitDuringPlayback(firstBlocked.nextCircuit, lastBlocked.nextCircuit, [])).toEqual({ phase: "open", remaining: 1 });
    expect(circuitDuringPlayback(firstBlocked.nextCircuit, lastBlocked.nextCircuit, lastBlocked.attempts.protected))
      .toEqual({ phase: "open", remaining: 0 });
    expect(circuitDuringPlayback(lastBlocked.nextCircuit, probe.nextCircuit, [])).toEqual({ phase: "half-open" });
    expect(circuitDuringPlayback(lastBlocked.nextCircuit, probe.nextCircuit, probe.attempts.protected))
      .toEqual({ phase: "closed", failures: 0 });
  });
});
