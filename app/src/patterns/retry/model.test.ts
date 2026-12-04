import { describe, expect, it } from "vitest";
import { defaultRetryConfig, retryModel } from "./model";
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
      attempts: [{ time: 0, outcome: "success" }],
      nextAttemptAt: null,
      callerResponse: { time: 0, outcome: "success" },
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
      attempts: [0, 1, 3, 7].map(time => ({ time, outcome: "failure" })),
      nextAttemptAt: null,
      callerResponse: { time: 7, outcome: "failure" },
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
    expect(done.attempts).toEqual(attemptTimes.map(time => ({ time, outcome: "failure" })));
    expect(done.nextAttemptAt).toBeNull();
  });

  it("replays the same timeline after reset", () => {
    const firstRun = run(defaultRetryConfig, 3);
    const secondRun = run(defaultRetryConfig, 3);

    expect(secondRun[0].callerResponse).toBeNull();
    expect(secondRun).toEqual(firstRun);
  });
});
