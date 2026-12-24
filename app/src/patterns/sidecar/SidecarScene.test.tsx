import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { copy } from "./copy";
import { snapshot } from "./model";
import type { Lane, SidecarScenario } from "./model";
import { SidecarScene } from "./SidecarScene";

function renderScene(scenario: SidecarScenario, lane: Lane, step: number) {
  const view = snapshot(scenario, lane, step);
  return renderToStaticMarkup(<SidecarScene scenario={scenario} lane={lane} step={step}
    view={view.apps[0]} tick={view.ticks[step - 1]} text={copy.en} />);
}

describe("sidecar flow scene", () => {
  it("does not invent request or telemetry events before a failure tick", () => {
    expect(renderScene("failure", "sidecar", 0)).not.toContain('data-event=');
    expect(renderScene("adopt", "library", 1)).not.toContain('data-event=');
  });

  it("shows failed requests only in the library lane and suppresses missing telemetry", () => {
    const library = renderScene("failure", "library", 3);
    const sidecar = renderScene("failure", "sidecar", 3);
    expect(library).toContain('data-outcome="failed"');
    expect(sidecar).toContain('data-outcome="served"');
    expect(library).toContain('data-event="request"');
    expect(sidecar).toContain('data-event="response"');
    expect(library).not.toContain('data-event="telemetry"');
    expect(sidecar).not.toContain('data-event="telemetry"');
  });

  it("resumes telemetry when the helper recovers", () => {
    expect(renderScene("failure", "sidecar", 5).match(/data-event="telemetry"/g)).toHaveLength(2);
  });
});
