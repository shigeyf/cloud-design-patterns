import { describe, expect, it } from "vitest";
import { backendCapacity, defaultRateLimitingConfig, simulateRateLimiting } from "./model";

describe("rate limiting", () => {
  it("paces an oversized burst through the same backend instead of rejecting queued work", () => {
    const frames = simulateRateLimiting({ ...defaultRateLimitingConfig, pace: 4 });
    expect(frames.map(frame => frame.capacity)).toEqual([backendCapacity, backendCapacity, backendCapacity]);
    expect(frames[0].direct).toEqual({
      sent: 10, accepted: 4, rejection: { count: 6, status: 429, retryAfter: 1 }, delivered: 4, dropped: 6,
    });
    expect(frames.map(({ direct, paced }) => [
      direct.sent, paced.sent, paced.backlog, paced.delivered, paced.queueWait, paced.rejection,
    ])).toEqual([
      [10, 4, 6, 4, 0, null],
      [0, 4, 2, 8, 6, null],
      [0, 2, 0, 10, 8, null],
    ]);
  });

  it("retains work after an imposed 429 and sends nothing until Retry-After expires", () => {
    const frames = simulateRateLimiting({ offered: 5, pace: 3, imposeCooldown: true });
    expect(frames[0].direct.rejection).toEqual({ count: 5, status: 429, retryAfter: 2 });
    expect(frames[0].paced.rejection).toEqual({ count: 3, status: 429, retryAfter: 2 });
    expect(frames.map(({ time, capacity, paced }) => [
      time, capacity, paced.sent, paced.accepted, paced.backlog, paced.resumeAt, paced.queueWait,
    ])).toEqual([
      [0, 0, 3, 0, 5, 2, 0],
      [1, 0, 0, 0, 5, 2, 5],
      [2, backendCapacity, 3, 3, 2, null, 10],
      [3, backendCapacity, 2, 2, 0, null, 12],
    ]);
    expect(frames.at(-1)?.paced.delivered).toBe(5);
    expect(frames.at(-1)?.direct.dropped).toBe(5);
  });

  it("adds queue delay when pacing below available backend capacity", () => {
    const faster = simulateRateLimiting({ offered: 4, pace: 4, imposeCooldown: false });
    const slower = simulateRateLimiting({ offered: 4, pace: 2, imposeCooldown: false });
    expect(faster.map(frame => frame.paced.backlog)).toEqual([0]);
    expect(slower.map(frame => frame.paced.backlog)).toEqual([2, 0]);
    expect(slower.at(-1)?.paced.queueWait).toBe(2);
    expect(slower[0].direct).toEqual(faster[0].direct);
  });

  it("does not report a 429 or pause when no requests are sent during the imposed cooldown", () => {
    const [frame] = simulateRateLimiting({ offered: 0, pace: 1, imposeCooldown: true });
    expect(frame.paced).toMatchObject({ sent: 0, backlog: 0, rejection: null, resumeAt: null });
    expect(frame.direct).toMatchObject({ sent: 0, delivered: 0, rejection: null });
  });
});
