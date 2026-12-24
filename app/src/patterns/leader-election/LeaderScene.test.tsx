import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { leaderCopy } from "./copy";
import { LeaderScene } from "./LeaderScene";
import { defaultLeaderConfig, leaderModel } from "./model";
import type { LeaderConfig } from "./model";

function frame(step: number, config: LeaderConfig = defaultLeaderConfig) {
  let state = leaderModel.initial(config);
  for (let i = 0; i < step; i++) state = leaderModel.advance(state, config);
  return state;
}

function scene(step: number, config = defaultLeaderConfig, reducedMotion = false) {
  const state = frame(step, config);
  return renderToStaticMarkup(<LeaderScene kind="election" lane={state.election} lease={state.election.lease}
    step={step} text={leaderCopy.en} reducedMotion={reducedMotion} />);
}

describe("leader election scene", () => {
  it("shows acquisition and refusals as requests and responses on the same routes", () => {
    const markup = scene(1);
    expect(markup.match(/data-channel="lease" data-active="true"/g)).toHaveLength(3);
    expect(markup.match(/data-channel="work" data-active="true"/g)).toHaveLength(1);
    expect(markup.match(/data-result="good"/g)).toHaveLength(1);
    expect(markup.match(/data-result="bad"/g)).toHaveLength(2);
    expect(markup).toContain('d="M102 75 L140 75 L140 100 L286 100"');
    expect(markup).toContain("--x0:286px;--y0:100px");
    expect(markup).toContain('data-lease="held"');
  });

  it("shows a leaderless gap and the later failover without inventing traffic from the crashed node", () => {
    const waiting = scene(4);
    expect(waiting).toContain('data-instance="A" data-health="down"');
    expect(waiting.match(/data-channel="work" data-active="true"/g)).toBeNull();
    expect(waiting.match(/data-channel="lease" data-active="true"/g)).toHaveLength(2);
    expect(waiting).toContain('data-target="stopped"');
    const failover = scene(9);
    expect(failover).toContain("Holder: B");
    expect(failover).toContain("Run by: B");
  });

  it("shows duplicate stale work, but not a guarded leader's stopped write", () => {
    const stalled = scene(12, { ...defaultLeaderConfig, scenario: "stall" });
    expect(stalled).toContain('data-instance="A" data-health="up" data-role="stale"');
    expect(stalled).toContain('data-target="duplicate"');
    expect(stalled.match(/data-channel="work" data-active="true"/g)).toHaveLength(2);
    const guarded = scene(12, { ...defaultLeaderConfig, scenario: "guarded" });
    expect(guarded).toContain('data-target="ok"');
    expect(guarded.match(/data-channel="work" data-active="true"/g)).toHaveLength(1);
  });

  it("keeps state and routes visible with motion disabled", () => {
    const markup = scene(1, defaultLeaderConfig, true);
    expect(markup).not.toContain('class="particle');
    expect(markup).toContain('data-channel="work" data-active="true"');
    expect(markup).toContain("Holder: A");
    expect(markup).toContain("Run by: A");
  });
});
