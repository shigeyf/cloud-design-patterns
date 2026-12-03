import { describe, expect, it } from "vitest";
import { defaultQueueSettings, queueModel } from "./model";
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
      expect([state.direct.rejected, state.buffered.rejected, state.buffered.waiting.length]).toEqual([6, 0, 6]);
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

  it("matches the no-queue result at capacity zero", () => {
    for (const state of run(36, "burst", { capacity: 0, processing: 1, normal: 0, burst: 30 })) {
      expect(state.buffered).toEqual(state.direct);
    }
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
          expect(lane.totalCompleted + lane.totalRejected + lane.waiting.length).toBe(state.totalArrivals);
        }
      }
    }
  });
});
