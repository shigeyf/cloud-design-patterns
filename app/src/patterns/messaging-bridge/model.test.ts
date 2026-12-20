import { describe, expect, it } from "vitest";
import { bridgeBatch, bridgeDown, crashStep, defaultBridgeSettings, destinationDown, messagingBridgeModel, outageStart } from "./model";
import type { BridgeConfig, BridgeScenario, BridgeSettings } from "./model";

function config(scenario: BridgeScenario, settings: Partial<BridgeSettings> = {}): BridgeConfig {
  return { scenario, settings: { ...defaultBridgeSettings, ...settings } };
}

function run(count: number, scenario: BridgeScenario, settings: Partial<BridgeSettings> = {}) {
  const current = config(scenario, settings);
  let state = messagingBridgeModel.initial(current);
  return Array.from({ length: count }, () => {
    state = messagingBridgeModel.advance(state, current);
    return state;
  });
}

function runToEnd(scenario: BridgeScenario, settings: Partial<BridgeSettings> = {}) {
  const current = config(scenario, settings);
  const states = [messagingBridgeModel.initial(current)];
  while (!messagingBridgeModel.isComplete?.(states[states.length - 1])) {
    states.push(messagingBridgeModel.advance(states[states.length - 1], current));
  }
  return states;
}

describe("messaging bridge", () => {
  it("delivers each message one step after it arrives, while the direct path rejects them all", () => {
    const states = runToEnd("normal");
    const end = states[states.length - 1];
    expect(end.step).toBe(9);
    expect(end.bridge).toMatchObject({ delivered: 8, deadLettered: 0, duplicates: 0, pending: 0, totalDelay: 8, changed: 0 });
    expect(end.direct).toMatchObject({ rejected: 8, pending: 0, changed: 1 });
  });

  it("does not forward a message in the step it arrives", () => {
    const [first, second] = run(2, "normal");
    expect(first.bridge).toMatchObject({ delivered: 0, pending: 1 });
    expect(first.bridge.flow).toMatchObject({ arrived: 1, read: 0, forwarded: 0 });
    expect(first.direct.rejected).toBe(0);
    expect(second.bridge).toMatchObject({ delivered: 1, pending: 1 });
    expect(second.direct.rejected).toBe(1);
  });

  it("isolates malformed messages in the dead-letter store without blocking the rest", () => {
    const end = runToEnd("malformed").at(-1);
    expect(end?.bridge).toMatchObject({ delivered: 6, deadLettered: 2, duplicates: 0, pending: 0 });
    expect(end?.bridge.messages.filter(message => message.status === "deadLettered").map(message => message.id)).toEqual([4, 8]);
    expect(end?.bridge.messages.filter(message => message.status === "delivered").every(message => message.copies === 1)).toBe(true);
  });

  it("dead-letters nothing when no message reaches the malformed interval", () => {
    const end = runToEnd("malformed", { messages: 4, interval: 8 }).at(-1);
    expect(end?.bridge).toMatchObject({ delivered: 4, deadLettered: 0 });
  });

  it("keeps messages in the source during a destination outage and delivers them all after it recovers", () => {
    const states = runToEnd("outage");
    const down = states[outageStart + 2];
    expect(destinationDown(down.step, config("outage"))).toBe(true);
    expect(down.bridge.pending).toBe(4);
    expect(down.bridge.delivered).toBe(1);
    expect(down.bridge.flow.failed).toBe(bridgeBatch);
    const end = states[states.length - 1];
    expect(end.bridge).toMatchObject({ delivered: 8, deadLettered: 0, duplicates: 0, pending: 0 });
    expect(end.bridge.totalDelay).toBeGreaterThan(8);
    expect(end.direct.rejected).toBe(8);
  });

  it("never reads more than one batch per step", () => {
    for (const state of runToEnd("outage")) expect(state.bridge.flow.read).toBeLessThanOrEqual(bridgeBatch);
  });

  it("redelivers a message when the bridge crashes before completing the source message", () => {
    const states = runToEnd("crash");
    const crashed = states[crashStep];
    expect(crashed.bridge.delivered).toBe(3);
    expect(crashed.bridge.messages.find(message => message.id === 3)).toMatchObject({ status: "queued", copies: 1 });
    expect(bridgeDown(crashStep + 1, config("crash"))).toBe(true);
    expect(states[crashStep + 1].bridge.flow.read).toBe(0);
    const end = states[states.length - 1];
    expect(end.bridge).toMatchObject({ delivered: 8, deadLettered: 0, duplicates: 1, pending: 0 });
    expect(end.bridge.messages.find(message => message.id === 3)?.copies).toBe(2);
  });

  it("is deterministic after a reset and does not mutate earlier states", () => {
    const first = runToEnd("crash");
    const second = runToEnd("crash");
    expect(second).toEqual(first);
    const settled = structuredClone(first[2]);
    messagingBridgeModel.advance(first[2], config("crash"));
    expect(first[2]).toEqual(settled);
  });
});
