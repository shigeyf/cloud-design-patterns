import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { geodeCopy } from "./copy";
import { GeodesDiagram, SingleDiagram } from "./Diagrams";
import { convergenceStep, defaultGeodeConfig, geodeModel } from "./model";
import type { GeodeConfig } from "./model";

function frame(config: GeodeConfig, step: number) {
  let state = geodeModel.initial(config);
  while (state.step < step) state = geodeModel.advance(state, config);
  return state;
}

function render(config: GeodeConfig, step: number, reducedMotion = false, single = false) {
  const state = frame(config, step);
  const Diagram = single ? SingleDiagram : GeodesDiagram;
  return renderToStaticMarkup(<Diagram lane={single ? state.single : state.geodes}
    step={step} config={config} text={geodeCopy.en} reducedMotion={reducedMotion} />);
}

describe("geode scene", () => {
  it("shows failed requests to the down region before redirecting the actual routes", () => {
    const config = { ...defaultGeodeConfig, scenario: "outage" } as const;
    const failed = render(config, 3);
    expect(failed).toContain('data-route-user="0" data-route-target="0"');
    expect(failed).toContain('data-backend="0" data-status="down"');
    expect(failed).toContain('data-packet="response" data-outcome="failed"');
    const redirected = render(config, 4);
    expect(redirected).toContain('data-route-user="0" data-route-target="1"');
    expect(redirected).not.toContain('data-packet="response" data-outcome="failed"');
    expect(render(config, 4, false, true)).toContain('data-packet="response" data-outcome="failed"');
  });

  it("shows replication only while the winning value is pending on other replicas", () => {
    const config = { ...defaultGeodeConfig, scenario: "writes" } as const;
    const pending = render(config, 3);
    expect(pending).toContain('data-backend="2" data-status="up" data-value="asia"');
    expect(pending).toContain('data-replication-target="0"');
    expect(pending).toContain('data-replication-target="2"');
    expect(pending).not.toContain('data-replication-target="1"');
    expect(render(config, convergenceStep(config))).not.toContain('data-packet="replication"');
    expect(render(config, 3, false, true)).not.toContain('data-packet="replication"');
  });

  it("follows the displayed routes in both directions and keeps a static view when motion is disabled", () => {
    const moving = render(defaultGeodeConfig, 1);
    expect(moving).toContain('d="M94 75 L225 255 L305 255 L438 75"');
    expect(moving).toContain('path="M94 75 L225 255 L305 255 L438 75"');
    expect(moving).toContain('path="M438 75 L305 255 L225 255 L94 75"');
    expect(render(defaultGeodeConfig, 0)).not.toContain('data-packet="request"');
    const still = render(defaultGeodeConfig, 1, true);
    expect(still).toContain('data-packet="request"');
    expect(still).not.toContain("<animateMotion");
  });
});
