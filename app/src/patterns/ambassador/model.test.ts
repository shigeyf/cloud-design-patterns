import { describe, expect, it } from "vitest";
import { ambassadorModel, callCount, defaultAmbassadorConfig, totals, verdict } from "./model";
import type { AmbassadorConfig } from "./model";

function play(config: AmbassadorConfig, steps = callCount) {
  let state = ambassadorModel.initial(config);
  for (let index = 0; index < steps; index++) state = ambassadorModel.advance(state, config);
  return state;
}

describe("ambassador", () => {
  it("adds one local hop and a log record per attempt, but changes nothing else, when the remote service is healthy", () => {
    const { calls } = play({ ...defaultAmbassadorConfig, scenario: "healthy" });

    expect(totals(calls, "direct")).toEqual({ failedCalls: 0, remoteAttempts: 4, logRecords: 0, wait: 8 });
    expect(totals(calls, "ambassador")).toEqual({ failedCalls: 0, remoteAttempts: 4, logRecords: 4, wait: 12 });
    expect(calls.map(verdict)).toEqual(["clean", "clean", "clean", "clean"]);
  });

  it("retries transient faults for the app with exponential backoff while the direct call fails", () => {
    const { calls } = play(defaultAmbassadorConfig);

    expect(calls[1].direct).toMatchObject({ outcome: "failure", attempts: [{ number: 1, status: 503 }] });
    expect(calls[1].ambassador.attempts.map(({ status, backoff }) => [status, backoff])).toEqual([[503, 0], [200, 1]]);
    expect(calls[3].ambassador.attempts.map(({ status, backoff }) => [status, backoff])).toEqual([[503, 0], [503, 1], [200, 2]]);
    expect(calls.map(verdict)).toEqual(["clean", "recovered", "clean", "recovered"]);
    expect(totals(calls, "direct").failedCalls).toBe(2);
    expect(totals(calls, "ambassador")).toMatchObject({ failedCalls: 0, remoteAttempts: 7, logRecords: 7 });
  });

  it("gives up at the retry limit, so a persistent outage still fails and multiplies remote attempts", () => {
    const { calls } = play({ scenario: "persistent", retryLimit: 2 });

    expect(calls.map(verdict)).toEqual(["clean", "exhausted", "exhausted", "exhausted"]);
    expect(calls[1].ambassador.attempts).toHaveLength(3);
    expect(totals(calls, "direct")).toMatchObject({ failedCalls: 3, remoteAttempts: 4 });
    expect(totals(calls, "ambassador")).toMatchObject({ failedCalls: 3, remoteAttempts: 10, logRecords: 10 });
  });

  it("fails a call whose fault outlasts a smaller retry limit", () => {
    const { calls } = play({ scenario: "transient", retryLimit: 1 });

    expect(calls[3].ambassador).toMatchObject({ outcome: "failure" });
    expect(calls[3].ambassador.attempts).toHaveLength(2);
    expect(totals(calls, "ambassador").failedCalls).toBe(1);
  });

  it("advances one call per step, stops after the last call, and replays identically", () => {
    const config = defaultAmbassadorConfig;
    const second = play(config, 2);
    const done = play(config);

    expect(second.step).toBe(2);
    expect(second.calls.map(({ call }) => call)).toEqual([1, 2]);
    expect(ambassadorModel.isComplete?.(second)).toBe(false);
    expect(ambassadorModel.isComplete?.(done)).toBe(true);
    expect(ambassadorModel.advance(done, config)).toBe(done);
    expect(play(config)).toEqual(done);
  });
});
