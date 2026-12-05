import { describe, expect, it } from "vitest";
import { defaultQueueSettings, queueDepthWindow, queueModel } from "./model";
import type { QueueConfig, QueueScenario, QueueSettings } from "./model";

function run(count: number, scenario: QueueScenario, settings: Partial<QueueSettings> = {}) {
  const config: QueueConfig = { scenario, settings: { ...defaultQueueSettings, ...settings } };
  let state = queueModel.initial(config);
  return Array.from({ length: count }, () => {
    state = queueModel.advance(state, config);
    return state;
  });
}

describe("queue-based load leveling", () => {
  it("absorbs the recurring one-step spikes and drains before the next spike", () => {
    const states = run(42, "burst");
    const bursts = [4, 15, 25, 35];
    expect(states.filter(state => state.arrivals === 9).map(state => state.step)).toEqual(bursts);
    for (const step of bursts) {
      const state = states[step - 1];
      expect(state.direct).toMatchObject({ dispatched: 9, completed: 1, timedOut: 8, rejected: 0 });
      expect(state.buffered).toMatchObject({ dispatched: 3, completed: 3, timedOut: 0, rejected: 0 });
      expect(state.buffered.waiting).toHaveLength(6);
      expect(states[step].direct).toMatchObject({ dispatched: 2, completed: 2, timedOut: 0 });
      expect(states.slice(step, step + 6).map(frame => frame.buffered.waiting.length)).toEqual([5, 4, 3, 2, 1, 0]);
    }
    for (const state of states.filter(state => !bursts.includes(state.step))) expect(state.arrivals).toBe(2);
  });

  it("preserves FIFO order, then rejects excess requests once sustained overload fills the queue", () => {
    const states = run(12, "sustained");
    expect(states.slice(3, 8).map(state => state.buffered.waiting.length)).toEqual([2, 4, 6, 8, 8]);
    expect(states[4].buffered.waiting).toEqual([5, 5, 5, 5]);
    expect(states[7].buffered.waiting).toEqual([7, 7, 7, 7, 7, 8, 8, 8]);
    expect(states.slice(3, 8).map(state => state.buffered.rejected)).toEqual([0, 0, 0, 0, 2]);
    const larger = run(14, "sustained", { capacity: 16 });
    expect(larger.find(state => state.buffered.rejected)?.step).toBe(12);
  });

  it("rejects excess work before the worker at capacity zero instead of smoothing the burst", () => {
    const spike = run(4, "burst", { capacity: 0, processing: 1, normal: 0, burst: 30 }).at(-1);
    expect(spike?.buffered).toMatchObject({ waiting: [], dispatched: 1, completed: 1, rejected: 29, timedOut: 0 });
    expect(spike?.direct).toMatchObject({ waiting: [], dispatched: 30, completed: 0, rejected: 0, timedOut: 30 });
  });

  it("counts wait in steps for completed requests only, including zero for same-step completion", () => {
    const [, , , burst, afterBurst, drained] = run(6, "burst", { capacity: 2 });
    expect(burst.buffered).toMatchObject({ completed: 3, rejected: 4, completedWait: 0, totalCompletedWait: 0 });
    expect(afterBurst.buffered).toMatchObject({ completed: 3, completedWait: 2, totalCompletedWait: 2 });
    expect(drained.buffered).toMatchObject({
      waiting: [], completed: 3, completedWait: 1, totalCompletedWait: 3, totalCompleted: 15, totalRejected: 4,
    });
    expect(drained.direct).toMatchObject({ totalCompletedWait: 0, totalCompleted: 11, totalTimedOut: 8, totalRejected: 0 });
  });

  it("shows longer waits without added worker throughput when sustained overload fills the queue", () => {
    const states = run(9, "sustained");
    const saturated = states[7];
    expect(saturated.direct).toMatchObject({ dispatched: 5, completed: 1, rejected: 0, timedOut: 4 });
    expect(saturated.buffered).toMatchObject({ completed: 3, rejected: 2, completedWait: 6, totalCompletedWait: 15 });
    expect(states.slice(3).map(state => state.buffered.dispatched)).toEqual([3, 3, 3, 3, 3, 3]);
  });

  it("keeps a bounded trace of post-processing depth and starts it empty on reset", () => {
    const states = run(42, "burst");
    const recent = states.slice(-queueDepthWindow);
    expect(states.at(-1)?.depthTrace).toEqual(recent.map(({ step, buffered }) => ({ step, depth: buffered.waiting.length })));
    expect(states[3].depthTrace).toEqual([
      { step: 1, depth: 0 }, { step: 2, depth: 0 }, { step: 3, depth: 0 }, { step: 4, depth: 6 },
    ]);
    const reset = queueModel.initial({ scenario: "burst", settings: defaultQueueSettings });
    expect(reset.depthTrace).toEqual([]);
    expect(reset.buffered).toMatchObject({ waiting: [], totalCompleted: 0, totalRejected: 0, totalCompletedWait: 0 });
  });

  it("accounts for every request under default and custom loads", () => {
    const cases = [
      { scenario: "burst", settings: {} },
      { scenario: "sustained", settings: {} },
      { scenario: "burst", settings: { capacity: 40, processing: 1, normal: 4, burst: 30 } },
    ] as const;
    for (const { scenario, settings } of cases) {
      for (const state of run(42, scenario, settings)) {
        expect(state.direct.waiting).toHaveLength(0);
        expect(state.buffered.waiting.length).toBeLessThanOrEqual("capacity" in settings ? settings.capacity : defaultQueueSettings.capacity);
        for (const lane of [state.direct, state.buffered]) {
          expect(lane.totalCompleted + lane.totalRejected + lane.totalTimedOut + lane.waiting.length).toBe(state.totalArrivals);
        }
      }
    }
  });
});
