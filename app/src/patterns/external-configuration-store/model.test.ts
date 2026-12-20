import { describe, expect, it } from "vitest";
import { badValue, baseline, configModel, defaultSettings, newValue, timeline } from "./model";
import type { ConfigSettings, ConfigState } from "./model";

function run(settings: ConfigSettings, steps = Infinity) {
  let state = configModel.initial(settings);
  const states = [state];
  while (!configModel.isComplete?.(state) && states.length <= steps) {
    state = configModel.advance(state, settings);
    states.push(state);
  }
  return states;
}

const last = (states: readonly ConfigState[]) => states[states.length - 1];

describe("external configuration store", () => {
  it("updates every instance through the store without a restart, while the package needs rebuilding and restarting", () => {
    const states = run(defaultSettings);
    expect(states).toHaveLength(5);
    expect(states[1].without.instances).toEqual([baseline, baseline, baseline]);
    expect(states[1].with.instances).toEqual([baseline, baseline, baseline]);
    expect(states[3].with.instances).toEqual([newValue, newValue, baseline]);
    const done = last(states);
    expect(done.without.instances).toEqual([newValue, newValue, newValue]);
    expect(done.with.instances).toEqual([newValue, newValue, newValue]);
    expect([done.without.restarts, done.with.restarts]).toEqual([3, 0]);
    expect([done.without.revisions, done.with.revisions]).toEqual([1, 1]);
  });

  it("scales the timeline with the instance count", () => {
    for (const instances of [2, 4]) {
      const settings = { ...defaultSettings, instances };
      expect(timeline(settings)).toHaveLength(instances + 1);
      expect(last(run(settings)).without.restarts).toBe(instances);
    }
  });

  it("confines a bad value to the first instance and restores it by editing the store", () => {
    const settings: ConfigSettings = { scenario: "bad", instances: 3 };
    const states = run(settings);
    expect(states[2].with.instances).toEqual([badValue, baseline, baseline]);
    expect(states[2].without.instances).toEqual([badValue, baseline, baseline]);
    const done = last(states);
    expect(done.with.instances).toEqual([baseline, baseline, baseline]);
    expect(done.without.instances).toEqual([baseline, baseline, baseline]);
    expect([done.without.revisions, done.with.revisions]).toEqual([2, 2]);
    expect([done.without.restarts, done.with.restarts]).toEqual([2, 0]);
  });

  it("stops at the end of the timeline and restarts deterministically", () => {
    const settings = { ...defaultSettings, instances: 2 };
    const done = last(run(settings));
    expect(configModel.advance(done, settings)).toBe(done);
    expect(configModel.initial(settings)).toEqual(configModel.initial(settings));
    expect(configModel.initial(settings).without.restarts).toBe(0);
  });
});
