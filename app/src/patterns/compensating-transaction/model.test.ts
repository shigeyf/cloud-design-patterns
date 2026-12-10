import { describe, expect, it } from "vitest";
import { compensationModel, defaultCompensationConfig, leftovers, scriptFor, totals, verdict } from "./model";
import type { CompensationConfig, CompensationState } from "./model";

function run(overrides: Partial<CompensationConfig> = {}) {
  const config = { ...defaultCompensationConfig, ...overrides };
  const states: CompensationState[] = [];
  let state = compensationModel.initial(config);
  while (!compensationModel.isComplete?.(state)) {
    state = compensationModel.advance(state, config);
    states.push(state);
  }
  return { config, states, final: states[states.length - 1] };
}

const undoSteps = (config: CompensationConfig, lane: "naive" | "safe") =>
  scriptFor(lane, config).flatMap(action => action.kind === "undo" ? [`${action.step}#${action.attempt}:${action.result}`] : []);

describe("compensating-transaction", () => {
  it("runs the same forward steps in both lanes and fails at the chosen step", () => {
    const { states } = run();
    expect(states.slice(0, 4).every(state => JSON.stringify(state.naive.last) === JSON.stringify(state.safe.last))).toBe(true);
    expect(states[3].safe.items.car.status).toBe("failed");
    expect(states[3].safe.items.email.status).toBe("booked");
  });

  it("compensates only completed steps, in reverse order, with a semantic fix for the irreversible one", () => {
    const { config, final } = run({ failures: 0 });
    expect(undoSteps(config, "safe")).toEqual(["email#1:done", "hotel#1:done", "flight#1:done"]);
    expect(final.safe.items).toMatchObject({
      flight: { status: "cancelled" }, hotel: { status: "cancelled" }, email: { status: "corrected" }, car: { status: "failed" },
    });
    expect(verdict(final.safe, true)).toBe("settled");
    expect(run({ failAt: "hotel", failures: 0 }).final.safe.items.email.status).toBe("idle");
    expect(undoSteps({ ...config, failAt: "hotel" }, "safe")).toEqual(["flight#1:done"]);
  });

  it("naive undo stops at the step that cannot be undone and leaves it uncorrected", () => {
    const { final } = run({ failures: 0 });
    expect(final.naive.items).toMatchObject({ flight: { status: "cancelled" }, hotel: { status: "cancelled" }, email: { status: "booked" } });
    expect(leftovers(final.naive)).toEqual(["email"]);
    expect(verdict(final.naive, true)).toBe("unresolved");
  });

  it("retries a transient failure and applies the cancellation once", () => {
    const { config, final } = run({ failures: 2 });
    expect(undoSteps(config, "safe").slice(2)).toEqual(["flight#1:retry", "flight#2:retry", "flight#3:done"]);
    expect(final.safe.items.flight).toEqual({ status: "cancelled", calls: 3, effects: 1 });
    expect(final.naive.items.flight.status).toBe("booked");
    expect(leftovers(final.naive)).toEqual(["flight", "hotel", "email"]);
  });

  it("is idempotent when the reply is lost: later attempts hit the already-applied cancellation", () => {
    const { config, final } = run({ fault: "lost", failures: 2 });
    const flight = scriptFor("safe", config).flatMap(action => action.kind === "undo" && action.step === "flight" ? [action] : []);
    expect(flight.map(action => [action.applied, action.duplicate])).toEqual([[true, false], [false, true], [false, true]]);
    expect(final.safe.items.flight).toEqual({ status: "cancelled", calls: 3, effects: 1 });
    expect(totals(final.safe).effects).toBe(3);
    expect(final.naive.items.flight.status).toBe("cancelled");
    expect(final.naive.items.hotel.status).toBe("booked");
  });

  it("gives up at the retry limit and raises an alert instead of retrying forever", () => {
    const { config, final } = run({ failures: 3, retryLimit: 2 });
    expect(undoSteps(config, "safe").slice(2)).toEqual(["flight#1:retry", "flight#2:gave-up"]);
    expect(final.safe.alert).toBe(true);
    expect(final.safe.items.flight.status).toBe("booked");
    expect(verdict(final.safe, true)).toBe("unresolved");
    expect(run({ failures: 3, retryLimit: 4 }).final.safe.items.flight.status).toBe("cancelled");
  });

  it("carries the total forward, ends exactly at the end of the longer lane and is deterministic after reset", () => {
    for (const overrides of [{}, { failAt: "hotel" as const }, { fault: "lost" as const, failures: 3, retryLimit: 5 }, { failures: 0 }]) {
      const first = run(overrides);
      const config = first.config;
      expect(first.states.every(state => state.total === first.states.length)).toBe(true);
      expect(first.states).toHaveLength(Math.max(scriptFor("naive", config).length, scriptFor("safe", config).length));
      expect(run(overrides).states).toEqual(first.states);
      expect(compensationModel.advance(first.final, config)).toBe(first.final);
    }
  });
});
