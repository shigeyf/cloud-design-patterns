import { describe, expect, it } from "vitest";
import { defaultReplySettings, finishStep, horizon, replyModel, syncHeld, timeoutStep } from "./model";
import type { ReplyConfig, ReplyScenario, ReplySettings } from "./model";

function run(count: number, scenario: ReplyScenario, settings: Partial<ReplySettings> = {}) {
  const config: ReplyConfig = { scenario, settings: { ...defaultReplySettings, ...settings } };
  let state = replyModel.initial(config);
  const states = Array.from({ length: count }, () => {
    state = replyModel.advance(state, config);
    return state;
  });
  return { states, config, last: states[count - 1] };
}

describe("asynchronous request-reply", () => {
  it("times out the synchronous call while the work keeps running, but the polling client still gets the result", () => {
    const { states, config, last } = run(14, "success");
    expect(finishStep(config)).toBe(7);
    expect(timeoutStep(config)).toBe(5);
    expect(last.sync).toMatchObject({ status: "timedOut", endedAt: 5, requests: 1 });
    expect(last.sync.log.map(({ kind }) => kind)).toEqual(["send", "timeout", "orphan"]);
    expect(states[4].working).toBe(true);
    expect(last.async).toMatchObject({ status: "done", knownAt: 7, requests: 4, pollSteps: [3, 5, 7] });
    expect(last.async.log.map(({ kind }) => kind)).toEqual(["accepted", "running", "running", "done"]);
  });

  it("holds the connection only as long as the work when it finishes before the timeout", () => {
    const { last } = run(14, "success", { processing: 2, timeout: 6 });
    expect(last.sync).toMatchObject({ status: "done", endedAt: 3 });
    expect(syncHeld(last.sync, 14)).toBe(2);
    expect(last.sync.log.map(({ kind }) => kind)).toEqual(["send", "response"]);
    expect(last.async.knownAt).toBe(3);
  });

  it("reports a failure through the final poll, and as an error response on the sync path when in time", () => {
    const quick = run(10, "failure", { processing: 2, timeout: 6 }).last;
    expect(quick.sync.status).toBe("failed");
    expect(quick.async.status).toBe("failed");
    expect(quick.async.log.at(-1)?.kind).toBe("failed");
    const slow = run(14, "failure").last;
    expect(slow.sync.status).toBe("timedOut");
    expect(slow.async).toMatchObject({ status: "failed", knownAt: 7 });
  });

  it("delays learning the result by up to the polling interval", () => {
    const { last } = run(20, "success", { interval: 4, processing: 6 });
    expect(last.async.pollSteps).toEqual([5, 9]);
    expect(last.async.knownAt).toBe(9);
    const eager = run(20, "success", { interval: 1, processing: 6 }).last;
    expect(eager.async.knownAt).toBe(7);
    expect(eager.async.requests).toBe(7);
  });

  it("completes only after both lanes settle and never advances past the horizon", () => {
    const { states, config } = run(30, "success");
    const done = states.find(state => replyModel.isComplete?.(state))!;
    expect(done.step).toBe(7);
    expect(done.step).toBeLessThanOrEqual(horizon(config));
    expect(replyModel.isComplete?.(states[3])).toBe(false);
  });

  it.each([{ processing: 1, timeout: 1, interval: 1 }, { processing: 12, timeout: 8, interval: 4 }])("is deterministic at boundaries %j", settings => {
    const first = run(24, "success", settings);
    expect(first.states).toEqual(run(24, "success", settings).states);
    expect(first.last.async.knownAt).not.toBeNull();
    expect(first.last.async.knownAt!).toBeLessThanOrEqual(horizon(first.config));
  });
});
