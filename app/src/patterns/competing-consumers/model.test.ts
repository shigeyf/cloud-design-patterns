import { describe, expect, it } from "vitest";
import { arrivalWindow, consumerModel, crashAfter, defaultConsumerSettings, downSteps, lockSteps, remaining } from "./model";
import type { ConsumerConfig, ConsumerScenario, ConsumerSettings } from "./model";

function run(count: number, scenario: ConsumerScenario, settings: Partial<ConsumerSettings> = {}) {
  const config: ConsumerConfig = { scenario, settings: { ...defaultConsumerSettings, ...settings } };
  let state = consumerModel.initial(config);
  return Array.from({ length: count }, () => {
    state = consumerModel.advance(state, config);
    return state;
  });
}

describe("competing consumers", () => {
  it("shares the same arrivals but finishes the backlog sooner with more consumers", () => {
    const states = run(30, "scale");
    const groupDone = states.find(state => consumerModel.isComplete?.(state))!;
    expect(groupDone.group.completed).toBe(12);
    expect(groupDone.step).toBeLessThan(10);
    expect(groupDone.single.completed).toBeLessThan(groupDone.group.completed);
    expect(states[29].single.completed).toBe(12);
  });

  it("conserves messages: queued + in flight + completed equals everything that arrived", () => {
    for (const scenario of ["scale", "crash"] as const) {
      for (const state of run(24, scenario)) {
        const arrived = Math.min(state.step, arrivalWindow) * defaultConsumerSettings.arrivals;
        for (const lane of [state.single, state.group]) expect(lane.completed + remaining(lane)).toBe(arrived);
      }
    }
  });

  it("gives each message to exactly one consumer at a time", () => {
    for (const state of run(24, "crash")) {
      const held = state.group.consumers.flatMap(({ message }) => (message ? [message.id] : []));
      expect(new Set(held).size).toBe(held.length);
      for (const id of held) expect(state.group.queue.some(message => message.id === id)).toBe(false);
    }
  });

  it("claims in consumer order and spreads the work", () => {
    const [first] = run(1, "scale");
    expect(first.group.claimed).toEqual([0, 1]);
    expect(first.single.claimed).toEqual([0]);
    const last = run(30, "scale")[29];
    expect(last.group.handled.reduce((total, count) => total + count, 0)).toBe(12);
    expect(last.group.handled).toEqual([3, 3, 3, 3]);
  });

  it("redelivers a crashed consumer's message after the lock expires, and others finish it", () => {
    const states = run(24, "crash");
    const crash = states.find(state => state.group.crashedNow)!;
    expect(crash.step).toBeGreaterThanOrEqual(crashAfter);
    const held = crash.group.consumers[0].message!;
    const returned = states.find(state => state.group.returned > 0)!;
    expect(returned.step).toBe(crash.step + lockSteps);
    expect(returned.group.queue.some(message => message.id === held.id)).toBe(false);
    expect(returned.group.redelivered).toBe(1);
    const last = states[23];
    expect(last.group.completed).toBe(12);
    expect(last.group.handled[0]).toBeLessThan(last.group.handled.reduce((total, count) => total + count, 0));
    expect(last.group.consumers[0].status).toBe("idle");
    expect(states.find(state => state.step === crash.step + downSteps)!.group.consumers[0].status).toBe("idle");
  });

  it("stalls the single consumer completely while it is down", () => {
    const states = run(24, "crash");
    const crash = states.find(state => state.single.crashedNow)!;
    const stalled = states.filter(state => state.step > crash.step && state.step < crash.step + downSteps);
    expect(stalled.every(state => state.single.completed === crash.single.completed)).toBe(true);
    expect(states[23].single.redelivered).toBe(1);
  });

  it("does not crash anything in the scale scenario and is deterministic on replay", () => {
    expect(run(24, "scale").some(state => state.group.crashed || state.single.crashed)).toBe(false);
    expect(run(24, "crash")).toEqual(run(24, "crash"));
  });

  it.each([1, 6])("handles %i consumer(s) at the boundaries", consumers => {
    const states = run(160, "crash", { consumers, arrivals: 6, work: 4 });
    expect(states[159].group.completed).toBe(36);
    expect(states[159].group.completed + remaining(states[159].group)).toBe(36);
  });
});
