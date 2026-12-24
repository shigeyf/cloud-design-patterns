import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { supervisorCopy } from "./copy";
import { Lane } from "./Lane";
import { defaultSupervisorConfig, supervisorModel } from "./model";
import type { SupervisorConfig, SupervisorState } from "./model";

function frameAt(config: SupervisorConfig, matches: (state: SupervisorState) => boolean) {
  let state = supervisorModel.initial(config);
  for (let i = 0; i < 30 && !matches(state); i++) state = supervisorModel.advance(state, config);
  expect(matches(state)).toBe(true);
  return state;
}

function render(state: SupervisorState, kind: "baseline" | "supervised") {
  return renderToStaticMarkup(<Lane kind={kind} lane={state[kind]} step={state.step}
    config={defaultSupervisorConfig} text={supervisorCopy.en} />);
}

describe("scheduler visualization", () => {
  it("shows a request, but no invented response for an agent that crashes", () => {
    const state = frameAt(defaultSupervisorConfig, frame => frame.baseline.events.some(event =>
      event.kind === "dispatch" && event.failing));
    const markup = render(state, "baseline");
    expect(markup).toContain('data-event="dispatch"');
    // The only response is for the preceding stock reservation, not the failed payment.
    expect(markup.match(/data-event="response"/g)).toHaveLength(1);
    expect(markup).not.toContain('data-event="ignored"');
    expect(markup).toContain("Not responding");
    expect(markup).not.toContain("State store");
    expect(markup).not.toContain('data-event="retry"');
  });

  it("shows a completion travelling back before the next request", () => {
    const state = frameAt(defaultSupervisorConfig, frame => frame.supervised.events.some(event => event.kind === "response")
      && frame.supervised.events.some(event => event.kind === "dispatch"));
    const markup = render(state, "supervised");
    expect(markup).toContain('data-event="response"');
    expect(markup).toContain('data-event="dispatch"');
    expect(markup).toContain("animation-delay:800ms");
  });

  it("routes an expired request from supervisor to scheduler before dispatching again", () => {
    const state = frameAt(defaultSupervisorConfig, frame => frame.supervised.events.some(event => event.kind === "retry"));
    const markup = render(state, "supervised");
    expect(markup).toContain('data-event="retry"');
    expect(markup).toContain('data-event="dispatch"');
    expect(markup).toContain("animation-delay:800ms");
    expect(markup).toContain("State store");
    expect(markup).toContain("Retries 1 / 3");
    expect(markup).toContain('data-event="record"');
    expect(markup).toContain('data-event="monitor"');
    expect(render(state, "baseline")).not.toContain('data-event="monitor"');
  });

  it("shows late ignored responses and gives up when retries are exhausted", () => {
    const slow = { ...defaultSupervisorConfig, scenario: "slow" as const };
    const late = frameAt(slow, frame => frame.supervised.events.some(event => event.kind === "ignored"));
    expect(render(late, "supervised")).toContain('data-event="ignored"');
    const permanent = { ...defaultSupervisorConfig, scenario: "permanent" as const, retries: 0 };
    const failed = frameAt(permanent, frame => frame.supervised.events.some(event => event.kind === "giveUp"));
    expect(render(failed, "supervised")).toContain('data-event="giveUp"');
    expect(render(failed, "supervised")).not.toContain('data-event="dispatch"');
  });
});
