import { describe, expect, it } from "vitest";
import { backendCapacity, defaultRateLimitingConfig, rateQueueDuringPlayback, simulateRateLimiting } from "./model";

describe("rate limiting", () => {
  it("delivers the same burst at the same time with fewer API calls when pacing matches capacity", () => {
    const frames = simulateRateLimiting(defaultRateLimitingConfig);
    expect(frames.map(frame => frame.capacity)).toEqual([backendCapacity, backendCapacity, backendCapacity]);
    expect(frames.map(({ direct, paced }) => [
      direct.sent, direct.accepted, direct.rejection, paced.sent, paced.backlog, paced.rejection,
    ])).toEqual([
      [10, 4, { count: 6, status: 429, retryAfter: 1 }, 4, 6, null],
      [6, 4, { count: 2, status: 429, retryAfter: 1 }, 4, 2, null],
      [2, 2, null, 2, 0, null],
    ]);
    expect(frames.at(-1)?.direct).toMatchObject({ delivered: 10, totalSent: 18, totalRejected: 8, completedAt: 2, backlog: 0 });
    expect(frames.at(-1)?.paced).toMatchObject({ delivered: 10, totalSent: 10, totalRejected: 0, completedAt: 2, queueWait: 8 });
  });

  it("retains work after an imposed 429 and sends nothing until Retry-After expires", () => {
    const frames = simulateRateLimiting({ offered: 5, pace: 3, imposeCooldown: true });
    expect(frames[0].direct.rejection).toEqual({ count: 5, status: 429, retryAfter: 2 });
    expect(frames[0].paced.rejection).toEqual({ count: 3, status: 429, retryAfter: 2 });
    expect(frames.map(({ direct }) => [direct.sent, direct.backlog, direct.resumeAt])).toEqual([
      [5, 5, 2], [0, 5, 2], [5, 1, 3], [1, 0, null],
    ]);
    expect(frames.map(({ time, capacity, paced }) => [
      time, capacity, paced.sent, paced.accepted, paced.backlog, paced.resumeAt, paced.queueWait,
    ])).toEqual([
      [0, 0, 3, 0, 5, 2, 0],
      [1, 0, 0, 0, 5, 2, 5],
      [2, backendCapacity, 3, 3, 2, null, 10],
      [3, backendCapacity, 2, 2, 0, null, 12],
    ]);
    expect(frames.at(-1)?.paced.delivered).toBe(5);
    expect(frames.at(-1)?.direct).toMatchObject({ delivered: 5, totalSent: 11, totalRejected: 6, completedAt: 3 });
  });

  it("adds queue delay when pacing below available backend capacity", () => {
    const faster = simulateRateLimiting({ offered: 4, pace: 4, imposeCooldown: false });
    const slower = simulateRateLimiting({ offered: 4, pace: 2, imposeCooldown: false });
    expect(faster.map(frame => frame.paced.backlog)).toEqual([0]);
    expect(slower.map(frame => frame.paced.backlog)).toEqual([2, 0]);
    expect(slower.at(-1)?.paced.queueWait).toBe(2);
    expect(slower[0].direct).toEqual(faster[0].direct);
    expect(slower.at(-1)?.direct).toMatchObject({ sent: 0, totalSent: 4, completedAt: 0 });
    expect(slower.at(-1)?.paced).toMatchObject({ totalSent: 4, completedAt: 1 });
  });

  it("does not report a 429 or pause when no requests are sent during the imposed cooldown", () => {
    const [frame] = simulateRateLimiting({ offered: 0, pace: 1, imposeCooldown: true });
    expect(frame.paced).toMatchObject({ sent: 0, backlog: 0, rejection: null, resumeAt: null });
    expect(frame.direct).toMatchObject({ sent: 0, delivered: 0, rejection: null });
  });

  it("counts six unsent requests before adding four returned 429 requests to the queue", () => {
    const [frame, paused] = simulateRateLimiting({ ...defaultRateLimitingConfig, imposeCooldown: true });
    expect(rateQueueDuringPlayback(frame.paced, false, false)).toEqual({ unsent: 0, retrying: 0, queued: 0 });
    expect(rateQueueDuringPlayback(frame.paced, true, false)).toEqual({ unsent: 6, retrying: 0, queued: 6 });
    expect(rateQueueDuringPlayback(frame.paced, true, true)).toEqual({ unsent: 6, retrying: 4, queued: 10 });
    expect(rateQueueDuringPlayback(paused.paced, true, false)).toEqual({ unsent: 6, retrying: 4, queued: 10 });
    const frames = simulateRateLimiting({ ...defaultRateLimitingConfig, imposeCooldown: true });
    expect(frames.slice(2).map(frame => rateQueueDuringPlayback(frame.paced, true, true))).toEqual([
      { unsent: 2, retrying: 4, queued: 6 },
      { unsent: 0, retrying: 2, queued: 2 },
      { unsent: 0, retrying: 0, queued: 0 },
    ]);
  });

  it("removes accepted requests from the queue without adding them back on arrival", () => {
    const [frame] = simulateRateLimiting(defaultRateLimitingConfig);
    expect(rateQueueDuringPlayback(frame.paced, true, false)).toEqual({ unsent: 6, retrying: 0, queued: 6 });
    expect(rateQueueDuringPlayback(frame.paced, true, true)).toEqual({ unsent: 6, retrying: 0, queued: 6 });
  });
});
