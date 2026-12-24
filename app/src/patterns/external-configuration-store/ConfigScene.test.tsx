import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ConfigScene, configRoutes } from "./ConfigScene";
import { configModel, defaultSettings } from "./model";

describe("configuration scene traffic", () => {
  const initial = configModel.initial(defaultSettings);
  const edited = configModel.advance(initial, defaultSettings);
  const applied = configModel.advance(edited, defaultSettings);

  it("shows an edit and acknowledgement between operator and source, not instances", () => {
    expect(configRoutes("with", edited.last, edited.with).map(route => route.path)).toEqual([
      "M96 82 H174", "M174 96 H96",
    ]);
    expect(configRoutes("without", null, initial.without)).toEqual([]);
  });

  it("deploys packages to the instance but reads external configuration from the store", () => {
    expect(configRoutes("without", applied.last, applied.without).map(route => route.path)).toEqual([
      "M246 82 H324", "M324 96 H246",
    ]);
    expect(configRoutes("with", applied.last, applied.with).map(route => route.path)).toEqual([
      "M324 82 H246", "M246 96 H324",
    ]);
  });

  it("shows failure only after a bad value reaches an instance and removes motion when disabled", () => {
    const settings = { ...defaultSettings, scenario: "bad" as const };
    const edit = configModel.advance(configModel.initial(settings), settings);
    const failed = configModel.advance(edit, settings);
    expect(configRoutes("with", edit.last, edit.with)[1].outcome).toBe("good");
    expect(configRoutes("with", failed.last, failed.with)[1].outcome).toBe("bad");
    const fixed = configModel.advance(failed, settings);
    const restored = configModel.advance(fixed, settings);
    expect(configRoutes("with", restored.last, restored.with)[1].outcome).toBe("good");
    const staticScene = renderToStaticMarkup(<ConfigScene name="with" lane={failed.with} event={failed.last} step={2} reducedMotion />);
    expect(staticScene).not.toContain("ecs-packet");
    expect(staticScene).toContain('data-state="bad"');
  });
});
