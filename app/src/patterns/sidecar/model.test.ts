import { describe, expect, it } from "vitest";
import { defaultSidecarConfig, metricKeys, requestsPerTick, sidecarModel, snapshot, stepCount } from "./model";
import type { SidecarScenario } from "./model";

const scenarios: SidecarScenario[] = ["adopt", "failure", "upgrade"];

describe("sidecar model", () => {
  it("adopting in three languages needs code changes and one helper per language only in the library lane", () => {
    const library = snapshot("adopt", "library", 3);
    const sidecar = snapshot("adopt", "sidecar", 3);
    expect(library.metrics).toMatchObject({ codeChanges: 3, helperBuilds: 3, templateEdits: 0, withCapability: 3 });
    expect(sidecar.metrics).toMatchObject({ codeChanges: 0, helperBuilds: 1, templateEdits: 3, withCapability: 3 });
    expect(library.apps.every(app => app.codeChanged)).toBe(true);
    expect(sidecar.apps.every(app => !app.codeChanged && app.helper === "ok")).toBe(true);
  });

  it("adopts one app per step and leaves the rest without the helper", () => {
    const { apps } = snapshot("adopt", "sidecar", 1);
    expect(apps.map(app => app.helper)).toEqual(["ok", "absent", "absent"]);
    expect(apps.map(app => app.version)).toEqual([1, null, null]);
  });

  it("a failing helper takes the app down only when it shares the process", () => {
    const library = snapshot("failure", "library", 5);
    const sidecar = snapshot("failure", "sidecar", 5);
    expect(library.metrics).toMatchObject({ okRequests: 3 * requestsPerTick, failedRequests: 2 * requestsPerTick, appRestarts: 1 });
    expect(sidecar.metrics).toMatchObject({ okRequests: 5 * requestsPerTick, failedRequests: 0, appRestarts: 0 });
    expect(snapshot("failure", "library", 3).apps[0]).toMatchObject({ helper: "failed", running: false });
    expect(snapshot("failure", "sidecar", 3).apps[0]).toMatchObject({ helper: "failed", running: true });
  });

  it("isolation does not close the telemetry gap in either lane", () => {
    expect(snapshot("failure", "library", 5).metrics.telemetryGap).toBe(2);
    expect(snapshot("failure", "sidecar", 5).metrics.telemetryGap).toBe(2);
    expect(snapshot("failure", "sidecar", 2).metrics.telemetryGap).toBe(0);
  });

  it("upgrading rebuilds app code only for the library, while both lanes roll out every app", () => {
    const library = snapshot("upgrade", "library", 2);
    const sidecar = snapshot("upgrade", "sidecar", 2);
    expect(library.metrics).toMatchObject({ codeChanges: 2, templateEdits: 0, appRollouts: 2, onNewVersion: 2 });
    expect(sidecar.metrics).toMatchObject({ codeChanges: 0, templateEdits: 2, appRollouts: 2, onNewVersion: 2 });
    expect(sidecar.apps.map(app => app.version)).toEqual([2, 2, 1]);
  });

  it("is deterministic, stops at the scenario length, and reports metrics for every scenario", () => {
    for (const scenario of scenarios) {
      const config = { ...defaultSidecarConfig, scenario };
      let state = sidecarModel.initial(config);
      for (let index = 0; index < stepCount(scenario) + 2; index++) state = sidecarModel.advance(state, config);
      expect(state.step).toBe(stepCount(scenario));
      expect(sidecarModel.isComplete?.(state)).toBe(true);
      expect(sidecarModel.initial(config)).toEqual({ step: 0, total: stepCount(scenario) });
      for (const lane of ["library", "sidecar"] as const) {
        const { metrics } = snapshot(scenario, lane, state.step);
        expect(metricKeys[scenario].every(key => metrics[key] !== undefined)).toBe(true);
      }
    }
  });
});
