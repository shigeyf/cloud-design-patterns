import { describe, expect, it } from "vitest";
import {
  bigBangPhase, defaultStranglerConfig, evaluateLane, lastStepOf, normalizeConfig, stranglerModel, timeline,
  type StranglerConfig, type StranglerState,
} from "./model";

const run = (config: StranglerConfig, steps: number) =>
  Array.from({ length: steps }).reduce<StranglerState>(state => stranglerModel.advance(state, config), stranglerModel.initial(config));

describe("strangler fig model", () => {
  it("migrates one slice per step and inserts a rollback right after the defective slice", () => {
    expect(timeline({ slices: 3, defect: 0 })).toEqual([
      { kind: "start" }, { kind: "migrate", slice: 1 }, { kind: "migrate", slice: 2 }, { kind: "migrate", slice: 3 },
    ]);
    expect(timeline({ slices: 3, defect: 2 }).map(event => event.kind)).toEqual(["start", "migrate", "migrate", "rollback", "migrate"]);
    expect(lastStepOf({ slices: 4, defect: 0 })).toBe(4);
    expect(lastStepOf(defaultStranglerConfig)).toBe(5);
  });

  it("stops at the last step, is deterministic and restarts from step 0", () => {
    expect(stranglerModel.initial(defaultStranglerConfig)).toEqual({ step: 0, lastStep: 5 });
    expect(run(defaultStranglerConfig, 9)).toEqual({ step: 5, lastStep: 5 });
    expect(stranglerModel.isComplete?.(run(defaultStranglerConfig, 4))).toBe(false);
    expect(stranglerModel.isComplete?.(run(defaultStranglerConfig, 5))).toBe(true);
    expect(run(defaultStranglerConfig, 3)).toEqual(run(defaultStranglerConfig, 3));
  });

  it("ignores a defect that points past the chosen number of slices", () => {
    expect(normalizeConfig({ slices: 2, defect: 3 })).toEqual({ slices: 2, defect: 0 });
    expect(normalizeConfig({ slices: 4, defect: 3 })).toEqual({ slices: 4, defect: 3 });
    expect(evaluateLane({ slices: 2, defect: 3 }, 2, true).impactedPeak).toBe(0);
  });

  it("grows the share of traffic on the new system slice by slice behind the facade", () => {
    const config: StranglerConfig = { slices: 4, defect: 0 };
    expect([0, 1, 2, 3, 4].map(step => evaluateLane(config, step, true).newShare)).toEqual([0, 40, 65, 85, 100]);
    expect(evaluateLane(config, 4, true)).toMatchObject({ impactedPeak: 0, rolledBack: 0 });
  });

  it("routes only the defective slice back to legacy with the facade", () => {
    const outcome = evaluateLane(defaultStranglerConfig, 4, true);
    expect(outcome.slices.map(item => [item.route, item.state])).toEqual([
      ["new", "live"], ["new", "live"], ["legacy", "rolledBack"], ["legacy", "legacy"],
    ]);
    expect(outcome).toMatchObject({ newShare: 65, impacted: 0, impactedPeak: 20, rolledBack: 1 });
    expect(evaluateLane(defaultStranglerConfig, 5, true)).toMatchObject({ newShare: 80, rolledBack: 1 });
  });

  it("exposes the defect at the facade step that migrates the defective slice", () => {
    const outcome = evaluateLane(defaultStranglerConfig, 3, true);
    expect(outcome.slices[2]).toMatchObject({ route: "new", state: "defective" });
    expect(outcome).toMatchObject({ newShare: 85, impacted: 20, impactedPeak: 20, rolledBack: 0 });
  });

  it("switches every slice at once and reverts all of them in the big-bang lane", () => {
    expect([0, 3, 4, 5].map(step => bigBangPhase(defaultStranglerConfig, step))).toEqual(["waiting", "waiting", "cutover", "rollback"]);
    expect(evaluateLane(defaultStranglerConfig, 3, false)).toMatchObject({ newShare: 0, impactedPeak: 0 });
    expect(evaluateLane(defaultStranglerConfig, 4, false)).toMatchObject({ newShare: 100, impacted: 20, impactedPeak: 20, rolledBack: 0 });
    const reverted = evaluateLane(defaultStranglerConfig, 5, false);
    expect(reverted).toMatchObject({ newShare: 0, impacted: 0, impactedPeak: 20, rolledBack: 4 });
    expect(reverted.slices.every(item => item.state === "rolledBack")).toBe(true);
  });

  it("ends both lanes on the new system when nothing is defective", () => {
    const config: StranglerConfig = { slices: 3, defect: 0 };
    expect(evaluateLane(config, 3, true)).toMatchObject({ newShare: 100, rolledBack: 0 });
    expect(evaluateLane(config, 3, false)).toMatchObject({ newShare: 100, rolledBack: 0 });
  });
});
