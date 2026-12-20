import { describe, expect, it } from "vitest";
import { bffModel, fullPayload, slowLinkUnitsPerSecond, summarize } from "./model";
import type { BffScenario } from "./model";

function run(scenario: BffScenario) {
  const config = { scenario };
  let state = bffModel.initial(config);
  const states = [state];
  while (state.step < state.total) {
    state = bffModel.advance(state, config);
    states.push(state);
  }
  return states;
}

describe("backends for frontends", () => {
  it("sends the same full payload to mobile from a shared backend, but only what mobile needs from its BFF", () => {
    const final = run("needs").at(-1)!;
    expect(final.shared.web.last).toEqual({ sent: fullPayload, used: 12, failed: false });
    expect(final.shared.mobile.last).toEqual({ sent: fullPayload, used: 2, failed: false });
    expect(final.bff.mobile.last).toEqual({ sent: 2, used: 2, failed: false });
    expect(summarize(final.shared)).toMatchObject({ web: 12, mobile: 12, unused: 10, mobileUnused: 10 });
    expect(summarize(final.bff)).toMatchObject({ web: 12, mobile: 2, unused: 0 });
  });

  it("accumulates virtual waiting time over a mobile session on a slow link", () => {
    const states = run("slow-network");
    expect(states.map(state => summarize(state.shared).mobileSeconds)).toEqual([0, 6, 12, 18]);
    expect(states.map(state => summarize(state.bff).mobileSeconds)).toEqual([0, 1, 3, 4]);
    expect(summarize(states.at(-1)!.shared).mobileUnused).toBe(3 * fullPayload - 8);
    expect(summarize(states.at(-1)!.bff).mobile).toBe(8);
    expect(slowLinkUnitsPerSecond).toBe(2);
  });

  it("breaks the unchanged mobile client only when the web change lands in the shared backend", () => {
    const states = run("web-change");
    expect(states.map(state => summarize(state.shared).coordinated)).toEqual([0, 2, 2, 2, 2]);
    expect(states.map(state => summarize(state.bff).coordinated)).toEqual([0, 1, 1, 1, 1]);
    expect(states.map(state => summarize(state.shared).changedContracts)).toEqual([0, 0, 2, 2, 2]);
    expect(states.map(state => summarize(state.bff).changedContracts)).toEqual([0, 0, 1, 1, 1]);
    const final = states.at(-1)!;
    expect(final.shared.web.last?.failed).toBe(false);
    expect(final.bff.web.last?.failed).toBe(false);
    expect(summarize(final.shared).mobileFailed).toBe(1);
    expect(final.shared.mobile.last).toEqual({ sent: 0, used: 0, failed: true });
    expect(summarize(final.bff).mobileFailed).toBe(0);
    expect(final.bff.mobile.last).toEqual({ sent: 2, used: 2, failed: false });
  });

  it("stops at the last step, is deterministic and restarts from the initial state", () => {
    const config = { scenario: "web-change" as const };
    const final = run("web-change").at(-1)!;
    expect(bffModel.advance(final, config)).toBe(final);
    expect(run("web-change")).toEqual(run("web-change"));
    expect(bffModel.initial(config)).toMatchObject({ step: 0, event: null, total: 4 });
  });
});
