import { describe, expect, it } from "vitest";
import { advanceThrottling, defaultThrottlingConfig, initialThrottlingState, simulateThrottling } from "./model";

describe("throttling", () => {
  it("rejects excess at the server without forwarding it to the same backend", () => {
    expect(simulateThrottling(defaultThrottlingConfig)).toEqual({
      capacity: 4,
      unprotected: { forwarded: 10, aboveCapacity: 6 },
      protected: {
        forwarded: 4,
        unusedCapacity: 0,
        rejection: { count: 6, status: 429, retryAfter: 1 },
      },
    });
  });

  it.each([0, 3, 4])("does not issue 429 or Retry-After within capacity (%d offered)", offered => {
    const result = simulateThrottling({ ...defaultThrottlingConfig, offered });
    expect(result.protected).toEqual({ forwarded: offered, unusedCapacity: 4 - offered, rejection: null });
    expect(result.unprotected).toEqual({ forwarded: offered, aboveCapacity: 0 });
  });

  it("reflects a changed capacity and returns the fixed demo Retry-After", () => {
    const result = simulateThrottling({ offered: 10, capacity: 8 });
    expect(result.protected.forwarded).toBe(8);
    expect(result.protected.rejection).toEqual({ count: 2, status: 429, retryAfter: 1 });
  });

  it("carries unfinished work across seconds while rejecting excess before the protected backend", () => {
    let state = initialThrottlingState(defaultThrottlingConfig);
    const frames = Array.from({ length: 3 }, () => {
      state = advanceThrottling(state, defaultThrottlingConfig);
      return state;
    });
    expect(frames.map(frame => [
      frame.step, frame.unprotected.pending, frame.unprotected.processed, frame.unprotected.totalProcessed,
      frame.protected.pending, frame.protected.processed, frame.protected.totalRejected,
    ])).toEqual([
      [1, 6, 4, 4, 0, 4, 6],
      [2, 12, 4, 8, 0, 4, 12],
      [3, 18, 4, 12, 0, 4, 18],
    ]);
    for (const { unprotected, protected: guarded } of frames) {
      expect(unprotected.totalProcessed + unprotected.pending).toBe(unprotected.totalForwarded);
      expect(guarded.totalProcessed + guarded.pending).toBe(guarded.totalForwarded);
    }
  });

  it("drains retained work without new sends and does not retry rejected requests", () => {
    let state = advanceThrottling(initialThrottlingState(defaultThrottlingConfig), defaultThrottlingConfig);
    const drained = Array.from({ length: 3 }, () => {
      state = advanceThrottling(state, defaultThrottlingConfig, 0);
      return state;
    });
    expect(drained.map(frame => [frame.unprotected.pending, frame.unprotected.processed])).toEqual([[2, 4], [0, 2], [0, 0]]);
    expect(drained.every(frame => frame.offered === 0 && frame.protected.forwarded === 0 && frame.protected.totalRejected === 6)).toBe(true);
    expect(state.unprotected).toMatchObject({ totalForwarded: 10, totalProcessed: 10 });
  });

  it.each([0, 3, 4])("does not accumulate work when each second's arrivals fit capacity (%d offered)", offered => {
    const config = { ...defaultThrottlingConfig, offered };
    let state = initialThrottlingState(config);
    for (let second = 1; second <= 3; second++) {
      state = advanceThrottling(state, config);
      expect(state.unprotected).toMatchObject({ pending: 0, totalProcessed: offered * second });
      expect(state.protected).toMatchObject({ pending: 0, totalRejected: 0 });
      expect(state.protected.rejection).toBeNull();
    }
  });
});
