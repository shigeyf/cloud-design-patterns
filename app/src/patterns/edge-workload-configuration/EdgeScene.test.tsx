import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EdgeScene } from "./EdgeScene";
import { replay, type EdgeSettings } from "./model";

function scene(settings: EdgeSettings, step: number, name: "with" | "without", reducedMotion = false) {
  const state = replay(settings, step)[step];
  return renderToStaticMarkup(<EdgeScene lane={state[name]} name={name} event={state.last} step={step} reducedMotion={reducedMotion} />);
}

describe("edge configuration scene", () => {
  const update: EdgeSettings = { scenario: "update", outage: 3 };

  it("shows a fetch and response, and reports only when the device stores configuration", () => {
    const stored = scene(update, 1, "with");
    const baseline = scene(update, 1, "without");
    expect(stored).toContain('data-traffic="fetch"');
    expect(stored).toContain('data-traffic="configuration"');
    expect(stored).toContain('data-traffic="report"');
    expect(baseline).toContain('data-traffic="configuration"');
    expect(baseline).not.toContain('data-traffic="report"');
  });

  it("shows an offline blocked fetch versus local work without cloud traffic", () => {
    const baseline = scene(update, 4, "without");
    const stored = scene(update, 4, "with");
    expect(baseline).toContain('data-link="down"');
    expect(baseline).toContain('data-traffic="blocked"');
    expect(baseline).not.toContain('data-traffic="configuration"');
    expect(stored).toContain('data-traffic="local-work"');
    expect(stored).not.toContain('data-traffic="fetch"');
    expect(stored).not.toContain('data-traffic="report"');
  });

  it("does not imply a delivery when a new cloud configuration is published offline", () => {
    const markup = scene(update, 3, "with");
    expect(markup).toContain('data-event="publish"');
    expect(markup).not.toContain("data-traffic=");
  });

  it("shows reconciliation after reconnecting and keeps static state when motion is disabled", () => {
    expect(scene(update, 6, "with")).not.toContain('data-traffic="fetch"');
    expect(scene(update, 6, "without")).toContain('data-traffic="fetch"');
    const markup = scene(update, 7, "with");
    expect(markup).toContain('data-traffic="configuration"');
    expect(markup).toContain('data-traffic="report"');
    const staticMarkup = scene(update, 4, "with", true);
    expect(staticMarkup).toContain('data-link="down"');
    expect(staticMarkup).toContain('class="ewc-storage stored"');
    expect(staticMarkup).not.toContain("data-traffic=");
  });
});
