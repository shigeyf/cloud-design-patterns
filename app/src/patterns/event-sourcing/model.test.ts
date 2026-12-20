import { describe, expect, it } from "vitest";
import { defaultEventSourcingConfig, eventSourcingModel, replayTo, scripts } from "./model";
import type { EventSourcingConfig, EventSourcingState, Scenario } from "./model";

function run(scenario: Scenario, overrides: Partial<EventSourcingConfig> = {}) {
  const config = { ...defaultEventSourcingConfig, scenario, ...overrides };
  const states: EventSourcingState[] = [];
  let state = eventSourcingModel.initial(config);
  while (!eventSourcingModel.isComplete?.(state)) {
    state = eventSourcingModel.advance(state, config);
    states.push(state);
  }
  return states;
}

const final = (scenario: Scenario, overrides: Partial<EventSourcingConfig> = {}) => run(scenario, overrides).at(-1)!;

describe("event-sourcing", () => {
  it("appends one event per change and keeps the overwritten state in step with the replayed state", () => {
    const states = run("timeTravel");
    expect(states.slice(0, 4).map(state => state.events.length)).toEqual([1, 2, 3, 4]);
    expect(states.slice(0, 4).map(state => state.balance)).toEqual([100, 70, 120, 100]);
    for (const state of states) expect(replayTo(state.events, [], state.events.length).balance).toBe(state.balance);
  });

  it("answers a balance at a past point by replay while an overwritten row cannot", () => {
    const states = run("timeTravel");
    expect(states[4].last?.sourced).toMatchObject({ kind: "answered", seq: 2, balance: 70, replay: { from: 0, to: 2 } });
    expect(states[5].last?.sourced).toMatchObject({ kind: "answered", seq: 3, balance: 120 });
    expect(states[4].last?.overwrite).toEqual({ kind: "unavailable" });
    expect(states.at(-1)?.asked).toBe(2);
  });

  it("corrects a mistake with a compensating event and still shows the mistaken state in the past", () => {
    const states = run("correction");
    expect(states[2].last?.sourced).toMatchObject({ kind: "appended", event: { type: "corrected", delta: -500, reverses: 2 } });
    expect(states[2].last?.overwrite).toEqual({ kind: "updated", before: 600, after: 100 });
    expect(states[3].events).toHaveLength(4);
    expect(states[3].events[1]).toEqual({ seq: 2, type: "deposited", delta: 500 });
    expect(states[4].last?.sourced).toMatchObject({ kind: "answered", seq: 2, balance: 600 });
    expect(states.at(-1)?.balance).toBe(150);
  });

  it("builds a projection that was not planned from the whole log", () => {
    const states = run("newView");
    expect(states.at(-1)?.last?.sourced).toEqual({ kind: "rebuilt", totalWithdrawn: 60, replay: { from: 0, to: 5 } });
    expect(states.at(-1)?.last?.overwrite).toEqual({ kind: "unavailable" });
  });

  it("replays only the events after the latest snapshot and takes a snapshot at the interval", () => {
    const states = run("snapshot", { snapshotEvery: 4 });
    expect(states[3].snapshots).toEqual([{ seq: 4, balance: 100 }]);
    expect(states[7].snapshots).toEqual([{ seq: 4, balance: 100 }, { seq: 8, balance: 130 }]);
    expect(states.slice(0, 8).map(state => state.last?.sourced.kind === "appended" ? state.last.sourced.replay.to - state.last.sourced.replay.from : -1))
      .toEqual([0, 1, 2, 3, 0, 1, 2, 3]);
    expect(states.at(-1)?.last?.sourced).toMatchObject({ kind: "answered", balance: 145, replay: { from: 4, to: 7 } });
    expect(states.at(-1)?.replayed).toBe(15);
  });

  it("replays more as the log grows when snapshots are off, and less with a shorter interval", () => {
    expect(final("snapshot", { snapshotEvery: 0 })).toMatchObject({ replayed: 35, snapshots: [] });
    expect(final("snapshot", { snapshotEvery: 2 }).replayed).toBe(5);
    expect(final("snapshot", { snapshotEvery: 1 }).replayed).toBe(0);
    expect(final("snapshot", { snapshotEvery: 0 }).balance).toBe(final("snapshot", { snapshotEvery: 2 }).balance);
  });

  it("carries the total forward, is deterministic after reset and stops at the end", () => {
    for (const scenario of Object.keys(scripts) as Scenario[]) {
      const states = run(scenario);
      expect(states).toHaveLength(scripts[scenario].length);
      expect(states.every(state => state.total === scripts[scenario].length)).toBe(true);
      expect(run(scenario)).toEqual(states);
    }
    const end = final("timeTravel");
    expect(eventSourcingModel.advance(end, defaultEventSourcingConfig)).toBe(end);
  });
});
