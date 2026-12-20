import { describe, expect, it } from "vitest";
import { arrivalsAt, defaultPipesSettings, messageCount, pipesModel } from "./model";
import type { LaneState, PipesConfig, PipesScenario, PipesSettings, PipesState } from "./model";

function run(scenario: PipesScenario, settings: Partial<PipesSettings> = {}, steps = 400) {
  const config: PipesConfig = { scenario, settings: { ...defaultPipesSettings, ...settings } };
  const states: PipesState[] = [];
  let state = pipesModel.initial(config);
  while (states.length < steps && !pipesModel.isComplete?.(state)) {
    state = pipesModel.advance(state, config);
    states.push(state);
  }
  return states;
}

function inSystem({ stages, completed }: LaneState) {
  const transit = stages.slice(0, -1).reduce((sum, stage) => sum + stage.finished.length, 0);
  return completed + transit + stages.reduce((sum, stage) => sum + stage.waiting.length + stage.busy.length, 0);
}

describe("pipes and filters", () => {
  it("hands a message to the next filter only after the previous filter finishes it", () => {
    const states = run("slowStage", { interval: 4 });
    expect(states[0].pipeline.stages.map(stage => stage.started)).toEqual([1, 0, 0]);
    expect(states[1].pipeline.stages.map(stage => stage.started)).toEqual([0, 1, 0]);
    expect(states.slice(0, 4).map(state => state.pipeline.completed)).toEqual([0, 0, 0, 0]);
    expect(states[4].pipeline).toMatchObject({ completed: 1, latencySum: 5 });
  });

  it("runs every filter at once on different messages when stages are balanced", () => {
    const states = run("balanced");
    expect(states[2].pipeline.stages.map(stage => stage.working)).toEqual([1, 1, 1]);
    expect(states[2].monolith.stages.map(stage => stage.working)).toEqual([1]);
    const last = states.at(-1);
    expect(last?.step).toBe(24);
    expect(last?.pipeline).toMatchObject({ finishedAt: 10, maxDepth: 0, latencySum: 3 * messageCount });
    expect(last?.monolith).toMatchObject({ finishedAt: 24, completed: messageCount, latencySum: 80 });
  });

  it("backs up only the pipe in front of the slow filter", () => {
    const states = run("slowStage");
    for (const { pipeline } of states) {
      expect(pipeline.stages[0].waiting).toHaveLength(0);
      expect(pipeline.stages[2].waiting).toHaveLength(0);
    }
    expect(states[8].pipeline.stages[1].waiting).toHaveLength(5);
    const last = states.at(-1);
    expect(last?.pipeline).toMatchObject({ maxDepth: 5, finishedAt: 26 });
    expect(last?.monolith.finishedAt).toBe(40);
  });

  it("removes the bottleneck by scaling only the slow filter", () => {
    const slow = run("slowStage").at(-1);
    const scaled = run("scaleOut").at(-1);
    expect(scaled?.pipeline).toMatchObject({ maxDepth: 0, finishedAt: 12 });
    expect(scaled?.monolith.finishedAt).toBe(slow?.monolith.finishedAt);
    const partial = run("scaleOut", { slowInstances: 2 }).at(-1);
    expect(partial?.pipeline.maxDepth).toBeGreaterThan(0);
    expect(partial?.pipeline.maxDepth).toBeLessThan(slow?.pipeline.maxDepth ?? 0);
    expect(run("scaleOut", { slowInstances: 1 }).at(-1)?.pipeline).toEqual(slow?.pipeline);
  });

  it("never loses or duplicates a message and stops after the configured arrivals are done", () => {
    for (const scenario of ["balanced", "slowStage", "scaleOut"] as const) {
      for (const interval of [1, 2, 4]) {
        const states = run(scenario, { interval, slowDuration: 8, slowInstances: 2 });
        for (const { arrived, monolith, pipeline } of states) {
          expect(inSystem(monolith)).toBe(arrived);
          expect(inSystem(pipeline)).toBe(arrived);
        }
        const last = states.at(-1);
        expect(last).toMatchObject({ arrived: messageCount, pipeline: { completed: messageCount }, monolith: { completed: messageCount } });
        expect(last && pipesModel.isComplete?.(last)).toBe(true);
      }
    }
    const arrivals = Array.from({ length: 40 }, (_, index) => arrivalsAt(index + 1, 4));
    expect(arrivals.indexOf(1)).toBe(0);
    expect(arrivals.reduce<number>((sum, count) => sum + count, 0)).toBe(messageCount);
  });

  it("replays identically after a reset", () => {
    const config: PipesConfig = { scenario: "slowStage", settings: defaultPipesSettings };
    expect(pipesModel.initial(config)).toMatchObject({ step: 0, arrived: 0 });
    expect(pipesModel.initial(config)).toEqual(pipesModel.initial(config));
    expect(run("slowStage")).toEqual(run("slowStage"));
  });
});
