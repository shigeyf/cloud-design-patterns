import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MaterializedViewFlow } from "./Demo";
import { materializedViewCopy } from "./copy";
import { defaultMaterializedViewConfig, materializedViewModel } from "./model";

const config = { ...defaultMaterializedViewConfig, scenario: "updates" as const };
const frame = (steps: number) => {
  let state = materializedViewModel.initial(config);
  for (let i = 0; i < steps; i++) state = materializedViewModel.advance(state, config);
  return state;
};
const render = (steps: number, lane: "direct" | "guarded") => renderToStaticMarkup(
  <MaterializedViewFlow state={frame(steps)} lane={lane} refreshEvery={config.refreshEvery} text={materializedViewCopy.en} />,
);

describe("materialized view flow", () => {
  it("routes queries to the source without a view and to the view with one", () => {
    expect(render(0, "guarded")).not.toContain('data-traffic=');
    const direct = render(1, "direct");
    const view = render(1, "guarded");
    expect(direct).not.toContain('data-route="view"');
    expect(direct).toContain("M109 145 L165 145 L165 195 L216 195");
    expect(view).toContain("M109 145 L165 145 L165 75 L216 75");
    expect(view).toContain('data-traffic="response"');
    expect(view).not.toContain('data-traffic="refresh"');
  });

  it("writes the source and refreshes only when the model schedules it", () => {
    const write = render(2, "guarded");
    expect(write).toContain("M109 145 L165 145 L165 195 L216 195");
    expect(write).not.toContain('data-traffic="refresh"');
    expect(write).toContain("stale (1 version behind the source)");
    const refreshed = render(3, "guarded");
    expect(refreshed).toContain('data-traffic="refresh"');
    expect(refreshed).toContain("M304 195 L330 195 L330 75 L304 75");
    expect(refreshed).toContain("mv-packet-stale");
    expect(refreshed).toContain("Refresh ran:");
    expect(render(3, "direct")).not.toContain('data-traffic="refresh"');
  });
});
