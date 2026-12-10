import { describe, expect, it } from "vitest";
import { choreographyModel, defaultChoreographySettings, inventoryDown, notificationActive, notificationAddedAt, outageStart } from "./model";
import type { ChoreographyConfig, ChoreographyScenario, ChoreographySettings } from "./model";

function config(scenario: ChoreographyScenario, settings: Partial<ChoreographySettings> = {}): ChoreographyConfig {
  return { scenario, settings: { ...defaultChoreographySettings, ...settings } };
}

function run(count: number, scenario: ChoreographyScenario, settings: Partial<ChoreographySettings> = {}) {
  const current = config(scenario, settings);
  let state = choreographyModel.initial(current);
  return Array.from({ length: count }, () => {
    state = choreographyModel.advance(state, current);
    return state;
  });
}

function runToEnd(scenario: ChoreographyScenario, settings: Partial<ChoreographySettings> = {}) {
  const current = config(scenario, settings);
  let state = choreographyModel.initial(current);
  while (!choreographyModel.isComplete?.(state)) state = choreographyModel.advance(state, current);
  return state;
}

describe("choreography", () => {
  it("completes every order in the same number of steps in both styles when nothing fails", () => {
    const end = runToEnd("normal");
    expect(end.step).toBe(7);
    for (const lane of [end.orchestrated, end.choreographed]) {
      expect(lane).toMatchObject({ completed: 4, stopped: 0, waiting: 0, totalSteps: 12, changed: 0 });
      expect(lane.orders.map(order => order.doneAt)).toEqual([4, 5, 6, 7]);
    }
    expect(end.choreographed.messages).toBe(16);
    expect(end.orchestrated.messages).toBe(28);
  });

  it("scales completion time with the service duration", () => {
    const end = runToEnd("normal", { orders: 1, duration: 3 });
    expect(end.choreographed.orders[0].doneAt).toBe(10);
    expect(end.orchestrated.totalSteps).toBe(9);
  });

  it("publishes each event only after the previous service finished, tagged with the order's correlation id", () => {
    const { choreographed } = runToEnd("normal", { orders: 1 });
    expect(choreographed.log).toEqual([
      { step: 1, order: 1, kind: "OrderPlaced", target: "payment" },
      { step: 2, order: 1, kind: "PaymentCompleted", target: "inventory" },
      { step: 3, order: 1, kind: "StockReserved", target: "shipping" },
      { step: 4, order: 1, kind: "OrderShipped", target: null },
    ]);
  });

  it("stops orchestrated flows that call the down service while choreographed events wait and resume", () => {
    const states = run(10, "outage");
    const duringOutage = states[4];
    expect(inventoryDown(outageStart, config("outage"))).toBe(true);
    expect(inventoryDown(outageStart + 3, config("outage"))).toBe(false);
    expect(duringOutage.orchestrated.orders.map(order => order.status)).toEqual(["stopped", "stopped", "stopped", "working"]);
    expect(duringOutage.choreographed).toMatchObject({ stopped: 0, waiting: 3 });
    const end = runToEnd("outage");
    expect(end.orchestrated).toMatchObject({ completed: 1, stopped: 3, waiting: 0 });
    expect(end.choreographed).toMatchObject({ completed: 4, stopped: 0, waiting: 0 });
    expect(end.choreographed.orders.map(order => order.doneAt)).toEqual([7, 7, 7, 7]);
    expect(end.choreographed.log.filter(entry => entry.kind === "held").map(entry => entry.order)).toEqual([1, 2, 3]);
  });

  it("lets orders that never reach the down service finish normally, and handles a one-step outage", () => {
    const end = runToEnd("outage", { orders: 6, outage: 1 });
    expect(end.orchestrated.orders.filter(order => order.status === "stopped").map(order => order.id)).toEqual([1]);
    expect(end.choreographed.completed).toBe(6);
    expect(end.choreographed.orders[0].doneAt).toBe(5);
  });

  it("scales the wait with the service duration and resumes where the service left off", () => {
    const settings = { orders: 1, duration: 2, outage: 2 };
    const stalled = run(4, "outage", settings)[3];
    expect(stalled.choreographed.orders[0]).toMatchObject({ stage: "inventory", progress: 0, status: "waiting" });
    expect(stalled.orchestrated.orders[0].status).toBe("stopped");
    expect(runToEnd("outage", settings).choreographed.orders[0].doneAt).toBe(8);
  });

  it("changes the orchestrator but no choreographed component when a participant is added", () => {
    const states = run(7, "newParticipant");
    expect(notificationActive(notificationAddedAt, config("newParticipant"))).toBe(true);
    expect(states[1].orchestrated.changed).toBe(0);
    expect(states[2].orchestrated.changed).toBe(1);
    expect(states.every(state => state.choreographed.changed === 0)).toBe(true);
    const end = runToEnd("newParticipant");
    expect(end.orchestrated.notified).toBe(4);
    expect(end.choreographed.notified).toBe(4);
    expect(end.choreographed.log.at(-1)).toMatchObject({ kind: "OrderShipped", target: "notification" });
  });

  it("is deterministic after a reset and ends playback once every order is resolved", () => {
    const current = config("outage", { orders: 3, outage: 2 });
    expect(choreographyModel.initial(current)).toEqual(choreographyModel.initial(current));
    expect(run(9, "outage", current.settings)).toEqual(run(9, "outage", current.settings));
    const end = runToEnd("outage", current.settings);
    expect(choreographyModel.isComplete?.(choreographyModel.initial(current))).toBe(false);
    expect(end.finished).toBe(true);
  });
});
