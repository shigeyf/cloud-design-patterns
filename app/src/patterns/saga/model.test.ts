import { describe, expect, it } from "vitest";
import { consistency, defaultSagaConfig, sagaModel, sagaPlan, standing } from "./model";
import type { Fail, SagaState } from "./model";

function run(fail: Fail) {
  const config = { ...defaultSagaConfig, fail };
  const states: SagaState[] = [];
  let state = sagaModel.initial(config);
  while (!sagaModel.isComplete?.(state)) {
    state = sagaModel.advance(state, config);
    states.push(state);
  }
  return states;
}

describe("saga", () => {
  it("commits every local transaction when nothing fails", () => {
    const final = run("none").at(-1);
    expect(final?.saga.order).toBe("confirmed");
    expect(final?.plain.order).toBe("confirmed");
    expect(final?.saga.compensations).toBe(0);
    expect(final?.saga.services).toEqual({ stock: "committed", payment: "committed", shipment: "committed" });
  });

  it("leaves earlier commits standing without a saga when shipment fails", () => {
    const final = run("shipment").at(-1);
    expect(final?.plain.order).toBe("failed");
    expect(final?.plain.services).toEqual({ stock: "committed", payment: "committed", shipment: "failed" });
    expect(final && consistency(final.plain)).toBe("inconsistent");
    expect(final && standing(final.plain)).toEqual(["stock", "payment"]);
  });

  it("compensates completed steps in reverse order and ends consistent", () => {
    const states = run("shipment");
    expect(states).toHaveLength(5);
    expect(states.map(state => state.saga.last).map(action => action && "command" in action ? action.command : null))
      .toEqual(["ReserveStock", "ChargePayment", "CreateShipment", "RefundPayment", "ReleaseStock"]);
    expect(states[2].saga.order).toBe("compensating");
    expect(consistency(states[2].saga)).toBe("running");
    const final = states[4];
    expect(final.saga.order).toBe("cancelled");
    expect(final.saga.compensations).toBe(2);
    expect(final.saga.services).toEqual({ stock: "compensated", payment: "compensated", shipment: "failed" });
    expect(consistency(final.saga)).toBe("consistent");
  });

  it("only compensates the step that completed when payment fails", () => {
    const states = run("payment");
    expect(states).toHaveLength(3);
    expect(states[1].saga.services.payment).toBe("failed");
    expect(states[2].saga.services.stock).toBe("compensated");
    expect(states[2].saga.compensations).toBe(1);
    expect(states[2].plain.services.stock).toBe("committed");
    expect(consistency(states[2].plain)).toBe("inconsistent");
  });

  it("chains each event as the trigger of the next step", () => {
    const plan = sagaPlan("shipment");
    expect(plan.map(action => action.trigger)).toEqual(["OrderPlaced", "StockReserved", "PaymentCharged", "ShipmentFailed", "PaymentRefunded"]);
  });

  it("runs both lanes through identical forward steps", () => {
    for (const state of run("shipment").slice(0, 3)) {
      expect(state.plain.last).toEqual(state.saga.last);
    }
  });

  it("carries the total forward, stops at the end and is deterministic after reset", () => {
    for (const fail of ["none", "payment", "shipment"] as const) {
      const first = run(fail);
      expect(first.every(state => state.total === first.length)).toBe(true);
      expect(run(fail)).toEqual(first);
      const config = { ...defaultSagaConfig, fail };
      const last = first.at(-1);
      expect(last && sagaModel.advance(last, config)).toBe(last);
    }
  });
});
