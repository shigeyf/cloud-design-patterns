import { describe, expect, it } from "vitest";
import { completedCount, convoyModel, defaultConvoySettings, groupProgress, messageCount, messageIndex, messagesPerGroup, utilization } from "./model";
import type { ConvoyBaseline, ConvoyConfig, ConvoyScenario, ConvoySettings, ConvoyState } from "./model";

const config = (scenario: ConvoyScenario, baseline: ConvoyBaseline = "competing", settings: Partial<ConvoySettings> = {}): ConvoyConfig =>
  ({ scenario, baseline, settings: { ...defaultConvoySettings, ...settings } });

function run(setup: ConvoyConfig, steps = 200) {
  const states = [convoyModel.initial(setup)];
  while (!convoyModel.isComplete?.(states[states.length - 1]) && states.length <= steps) {
    states.push(convoyModel.advance(states[states.length - 1], setup));
  }
  return states;
}

const last = (states: readonly ConvoyState[]) => states[states.length - 1];

describe("sequential convoy model", () => {
  it("does nothing before the first step and settles nothing before a message has been processed", () => {
    const setup = config("interleaved");
    const [initial, first, second] = run(setup);
    expect(initial.step).toBe(0);
    expect(completedCount(initial.sessions)).toBe(0);
    expect(first.sessions.consumers.filter(consumer => consumer.started)).toHaveLength(3);
    expect(completedCount(first.sessions)).toBe(0);
    expect(completedCount(second.sessions)).toBe(3);
  });

  it("orders each group with sessions while the naive consumers break the order", () => {
    const states = run(config("interleaved"));
    const { baseline, sessions } = last(states);
    expect(sessions.violations).toBe(0);
    expect(baseline.violations).toBeGreaterThan(0);
    expect(sessions.finishedAt).toBe(6);
    expect(baseline.finishedAt).toBeLessThanOrEqual(sessions.finishedAt ?? 0);
    states.forEach(({ sessions: lane }) => {
      for (let group = 0; group < 3; group += 1) {
        for (let seq = 1; seq < messagesPerGroup; seq += 1) {
          expect(!lane.done[messageIndex(3, group, seq)] || lane.done[messageIndex(3, group, seq - 1)]).toBe(true);
        }
      }
    });
  });

  it("keeps a single consumer ordered but slower than the sessions", () => {
    const { baseline, sessions } = last(run(config("interleaved", "single")));
    expect(baseline.violations).toBe(0);
    expect(baseline.finishedAt).toBe(18);
    expect(sessions.finishedAt).toBe(6);
  });

  it("delays only the slow message's own group with sessions, but everyone with a single consumer", () => {
    const states = run(config("slowMessage", "single"));
    const { baseline, sessions } = last(states);
    expect(sessions.finishedAt).toBe(8);
    expect(baseline.finishedAt).toBe(20);
    const atSix = states[6];
    expect(groupProgress(atSix.sessions, 3)).toEqual([2, 3, 3]);
    expect(groupProgress(atSix.baseline, 3).every(progress => progress < 3)).toBe(true);
  });

  it("lets another consumer take over a crashed consumer's session and reprocess the last message", () => {
    const states = run(config("consumerFailure"));
    const { sessions } = last(states);
    expect(sessions.violations).toBe(0);
    expect(sessions.duplicates).toBe(1);
    expect(sessions.finishedAt).toBe(11);
    const crashed = states.find(({ sessions: lane }) => lane.unsettled);
    expect(crashed?.step).toBe(4);
    expect(crashed?.sessions.unsettled?.releaseAt).toBe(8);
    expect(groupProgress(states[6].sessions, 3)).toEqual([1, 3, 3]);
    const takeover = states[8].sessions.consumers.find(consumer => consumer.group === 0);
    expect(takeover).toBeDefined();
    expect(states[8].sessions.unsettled).toBeNull();
    expect(states[8].sessions.consumers.indexOf(takeover ?? states[8].sessions.consumers[0])).not.toBe(crashed?.sessions.unsettled?.consumer);
  });

  it("is a single failure that stops everything for a single consumer and lets later messages overtake for naive consumers", () => {
    const single = last(run(config("consumerFailure", "single"))).baseline;
    expect(single.violations).toBe(0);
    expect(single.duplicates).toBe(1);
    const naive = last(run(config("consumerFailure", "competing"))).baseline;
    expect(naive.violations).toBeGreaterThan(0);
    expect(naive.duplicates).toBe(1);
  });

  it("never lets two consumers hold the same session and always finishes within the setting bounds", () => {
    for (const scenario of ["interleaved", "slowMessage", "consumerFailure"] as const) {
      for (const [groups, consumers, problemSteps] of [[2, 1, 3], [5, 5, 8], [5, 2, 3], [2, 5, 8], [4, 3, 5]]) {
        const states = run(config(scenario, "competing", { groups, consumers, problemSteps }));
        const final = last(states);
        expect(convoyModel.isComplete?.(final)).toBe(true);
        expect(completedCount(final.sessions)).toBe(messageCount(groups));
        expect(final.sessions.violations).toBe(0);
        states.forEach(({ sessions: lane }, step) => {
          const held = lane.consumers.flatMap(consumer => consumer.group === null ? [] : [consumer.group]);
          expect(new Set(held).size).toBe(held.length);
          expect(utilization(lane, step)).toBeLessThanOrEqual(1);
        });
      }
    }
  });

  it("is deterministic and resets to the same initial state", () => {
    const setup = config("consumerFailure");
    expect(run(setup)).toEqual(run(setup));
    expect(convoyModel.initial(setup)).toEqual(convoyModel.initial(setup));
    expect(last(run(setup)).step).toBeGreaterThan(0);
  });
});
