import { describe, expect, it } from "vitest";
import { burst, defaultOffloadConfig, floodBursts, gapService, offloadModel, summarize } from "./model";
import type { OffloadConfig } from "./model";

function run(overrides: Partial<OffloadConfig> = {}, steps?: number) {
  const config = { ...defaultOffloadConfig, ...overrides };
  let state = offloadModel.initial(config);
  const states = [state];
  for (let index = 0; index < (steps ?? state.total); index++) {
    state = offloadModel.advance(state, config);
    states.push(state);
  }
  return states;
}

describe("gateway offloading", () => {
  it("lets the one service without an authentication check accept an unauthenticated request, while the gateway rejects it before every service", () => {
    const states = run({ scenario: "auth-gap", services: 4 });
    const final = states.at(-1)!;
    expect(states.map(state => summarize(state.without, false).leaked)).toEqual([0, 0, 0, 1, 1]);
    expect(states.map(state => summarize(state.without, false).reached)).toEqual([0, 1, 2, 3, 4]);
    expect(summarize(final.offloaded, true)).toMatchObject({ leaked: 0, reached: 0, edgeRejected: 4, places: 1 });
    expect(summarize(final.without, false).places).toBe(4);
    expect(final.without.services[gapService].accepted).toBe(1);
    expect(final.without.services.filter(service => service.invalidReceived === 1)).toHaveLength(4);
  });

  it("needs one change at the gateway but a change per service without it", () => {
    const states = run({ scenario: "certificate", services: 5 });
    expect(states.map(state => summarize(state.without, false).stale)).toEqual([5, 4, 3, 2, 1, 0]);
    expect(states.map(state => summarize(state.offloaded, true).stale)).toEqual([1, 0, 0, 0, 0, 0]);
    expect(states.map(state => summarize(state.without, false).updated)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(states[2].without.services.map(service => service.certificateUpdated)).toEqual([true, true, false, false, false]);
    expect(states.every(state => state.requests.length === 0)).toBe(true);
  });

  it("keeps valid traffic identical but stops invalid requests before the services", () => {
    const states = run({ scenario: "flood", services: 3 });
    const invalidPerBurst = burst.filter(kind => kind !== "valid").length;
    const final = states.at(-1)!;
    const without = summarize(final.without, false);
    const offloaded = summarize(final.offloaded, true);
    expect(states).toHaveLength(floodBursts + 1);
    expect(without).toMatchObject({ reached: burst.length * floodBursts, invalidReached: invalidPerBurst * floodBursts, leaked: 0 });
    expect(offloaded).toMatchObject({ invalidReached: 0, edgeRejected: invalidPerBurst * floodBursts });
    expect(offloaded.validServed).toBe(without.validServed);
    expect(offloaded.reached + offloaded.edgeRejected).toBe(without.reached);
  });

  it("completes after the scenario's last step and ignores further advances", () => {
    const states = run({ scenario: "flood" });
    const final = states.at(-1)!;
    expect(offloadModel.isComplete?.(states[floodBursts - 1])).toBe(false);
    expect(offloadModel.isComplete?.(final)).toBe(true);
    expect(offloadModel.advance(final, { ...defaultOffloadConfig, scenario: "flood" })).toBe(final);
  });

  it("is deterministic and rebuilds the same state after reset", () => {
    expect(run({ scenario: "flood", services: 5 })).toEqual(run({ scenario: "flood", services: 5 }));
    expect(offloadModel.initial({ scenario: "auth-gap", services: 3 })).toEqual(run({ scenario: "auth-gap" }, 0)[0]);
  });
});
