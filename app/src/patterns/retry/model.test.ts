import { describe, expect, it } from "vitest";
import { defaultRetryConfig, retryModel, tickRetryClock } from "./model";
import type { RetryConfig } from "./model";

function run(config: RetryConfig, count: number) {
  const states = [retryModel.initial(config)];
  for (let index = 0; index < count; index++) {
    states.push(retryModel.advance(states[index], config));
  }
  return states;
}

describe("retry", () => {
  it("succeeds on the first attempt when the dependency is healthy", () => {
    const [initial, done, afterDone] = run({ ...defaultRetryConfig, scenario: "normal" }, 2);

    expect(initial.attempts).toEqual([]);
    expect(initial.callerResponse).toBeNull();
    expect(done).toEqual({
      step: 1,
      time: 0,
      attempts: [{ time: 0, outcome: "success", status: 200 }],
      nextAttemptAt: null,
      callerResponse: { time: 0, outcome: "success", status: 200 },
    });
    expect(afterDone).toBe(done);
  });

  it("attempts once per step at the scheduled time and succeeds when the dependency recovers", () => {
    const states = run(defaultRetryConfig, 3);

    expect(states.map(({ step, time, attempts, nextAttemptAt, callerResponse }) => [
      step, time, attempts.length, attempts[step - 1]?.outcome, nextAttemptAt, callerResponse?.outcome,
    ])).toEqual([
      [0, 0, 0, undefined, 0, undefined],
      [1, 0, 1, "failure", 1, undefined],
      [2, 1, 2, "failure", 3, undefined],
      [3, 3, 3, "success", null, "success"],
    ]);
  });

  it("exhausts the retries during a persistent outage without scheduling another wait", () => {
    const [, , , , done, afterDone] = run({ ...defaultRetryConfig, scenario: "persistent" }, 5);

    expect(done).toEqual({
      step: 4,
      time: 7,
      attempts: [0, 1, 3, 7].map(time => ({ time, outcome: "failure", status: 503 })),
      nextAttemptAt: null,
      callerResponse: { time: 7, outcome: "failure", status: 503 },
    });
    expect(afterDone).toBe(done);
  });

  it.each([
    { retryLimit: 0, attemptTimes: [0] },
    { retryLimit: 1, attemptTimes: [0, 1] },
  ])("stops before recovery with a retry limit of $retryLimit", ({ retryLimit, attemptTimes }) => {
    const config = { ...defaultRetryConfig, retryLimit };
    const firstAttempt = run(defaultRetryConfig, 1)[1].attempts[0];
    const states = run(config, retryLimit + 1);
    const done = states[retryLimit + 1];

    expect(done.attempts[0]).toEqual(firstAttempt);
    expect(done.attempts).toEqual(attemptTimes.map(time => ({ time, outcome: "failure", status: 503 })));
    expect(done.nextAttemptAt).toBeNull();
  });

  it("waits for the 429 Retry-After when it exceeds the initial backoff", () => {
    const config: RetryConfig = { ...defaultRetryConfig, scenario: "throttled" };
    const [, limited, done] = run(config, 2);
    expect(limited.attempts).toEqual([{ time: 0, outcome: "failure", status: 429, retryAfter: 3 }]);
    expect(limited.nextAttemptAt).toBe(3);
    expect(limited.callerResponse).toBeNull();
    expect(done.callerResponse).toEqual({ time: 3, outcome: "success", status: 200 });
    expect(run({ ...config, retryLimit: 0 }, 1)[1].callerResponse?.status).toBe(429);
  });

  it("ticks through each Retry-After second without sending until the deadline", () => {
    const config: RetryConfig = { ...defaultRetryConfig, scenario: "throttled" };
    const [idle, initial] = run(config, 1);
    expect(tickRetryClock(idle, config)).toBe(idle);
    const secondOne = tickRetryClock(initial, config);
    const secondTwo = tickRetryClock(secondOne, config);
    const done = tickRetryClock(secondTwo, config);
    expect([secondOne, secondTwo, done].map(state => [state.time, state.attempts.map(attempt => attempt.time)]))
      .toEqual([[1, [0]], [2, [0]], [3, [0, 3]]]);
    expect(done.callerResponse?.status).toBe(200);
    expect(tickRetryClock(done, config)).toBe(done);
  });

  it("keeps the proxy waiting between retries when the exponential backoff doubles", () => {
    const initial = run(defaultRetryConfig, 1)[1];
    const states = [initial];
    for (let second = 1; second <= 3; second++) {
      states.push(tickRetryClock(states[second - 1], defaultRetryConfig));
    }
    expect(states.map(state => [state.time, state.attempts.map(attempt => attempt.time)]))
      .toEqual([[0, [0]], [1, [0, 1]], [2, [0, 1]], [3, [0, 1, 3]]]);
  });

  it("returns a non-retryable 400 immediately even with retries available", () => {
    const [, done, afterDone] = run({ ...defaultRetryConfig, scenario: "bad-request" }, 2);
    expect(done.attempts).toEqual([{ time: 0, outcome: "failure", status: 400 }]);
    expect(done.nextAttemptAt).toBeNull();
    expect(done.callerResponse).toBe(done.attempts[0]);
    expect(afterDone).toBe(done);
  });

  it("replays the same timeline after reset", () => {
    const firstRun = run(defaultRetryConfig, 3);
    const secondRun = run(defaultRetryConfig, 3);

    expect(secondRun[0].callerResponse).toBeNull();
    expect(secondRun).toEqual(firstRun);
  });
});
