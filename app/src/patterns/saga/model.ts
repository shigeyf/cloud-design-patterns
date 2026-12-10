import type { StepModel } from "../../simulation/useSimulation";

export type Fail = "none" | "payment" | "shipment";
export type Mode = "orchestration" | "choreography";
export type SagaConfig = { fail: Fail; mode: Mode };
export const defaultSagaConfig: SagaConfig = { fail: "shipment", mode: "orchestration" };

export const services = ["stock", "payment", "shipment"] as const;
export type ServiceId = (typeof services)[number];
export type Lane = "plain" | "saga";
export type Local = "none" | "committed" | "failed" | "compensated";
export type OrderStatus = "pending" | "confirmed" | "failed" | "compensating" | "cancelled";
export type Phase = "forward" | "compensate";

export type Action =
  | { phase: Phase; service: ServiceId; ok: boolean; command: string; trigger: string; event: string }
  | { phase: "idle" };

const commands: Record<Phase, Record<ServiceId, string>> = {
  forward: { stock: "ReserveStock", payment: "ChargePayment", shipment: "CreateShipment" },
  compensate: { stock: "ReleaseStock", payment: "RefundPayment", shipment: "CancelShipment" },
};
const events = {
  forward: { stock: ["StockReserved", "StockFailed"], payment: ["PaymentCharged", "PaymentFailed"], shipment: ["ShipmentCreated", "ShipmentFailed"] },
  compensate: { stock: ["StockReleased"], payment: ["PaymentRefunded"], shipment: ["ShipmentCancelled"] },
} as const;

export type StepAction = Exclude<Action, { phase: "idle" }>;
type Step = Omit<StepAction, "trigger">;

/** The saga's own sequence: forward steps up to the failure, then compensations in reverse order. */
export function sagaPlan(fail: Fail): readonly StepAction[] {
  const failIndex = fail === "none" ? -1 : services.indexOf(fail);
  const forward = (failIndex < 0 ? services : services.slice(0, failIndex + 1)).map((service, index): Step => {
    const ok = index !== failIndex;
    return { phase: "forward", service, ok, command: commands.forward[service], event: events.forward[service][ok ? 0 : 1] };
  });
  const undo = failIndex < 0 ? [] : services.slice(0, failIndex).reverse().map((service): Step => (
    { phase: "compensate", service, ok: true, command: commands.compensate[service], event: events.compensate[service][0] }
  ));
  let trigger = "OrderPlaced";
  return [...forward, ...undo].map(step => {
    const action = { ...step, trigger };
    trigger = step.event;
    return action;
  });
}

/** Without a saga nobody reacts to the failure, so only the forward calls happen. */
const planFor = (lane: Lane, fail: Fail): readonly Action[] =>
  sagaPlan(fail).map(action => lane === "saga" || action.phase === "forward" ? action : { phase: "idle" });

export type LaneState = {
  services: Record<ServiceId, Local>;
  order: OrderStatus;
  compensations: number;
  log: readonly string[];
  last: Action | null;
};

export type SagaState = { step: number; total: number; plain: LaneState; saga: LaneState };

const emptyLane = (): LaneState => ({
  services: { stock: "none", payment: "none", shipment: "none" },
  order: "pending", compensations: 0, log: [], last: null,
});

export const standing = ({ services: locals }: LaneState) => services.filter(service => locals[service] === "committed");

export type Consistency = "running" | "consistent" | "inconsistent";
export function consistency(lane: LaneState): Consistency {
  if (lane.order === "confirmed" || lane.order === "cancelled") return "consistent";
  if (lane.order === "failed") return standing(lane).length > 0 ? "inconsistent" : "consistent";
  return "running";
}

function apply(lane: LaneState, action: Action, withSaga: boolean): LaneState {
  if (action.phase === "idle") return { ...lane, last: action };
  const locals: Record<ServiceId, Local> = {
    ...lane.services,
    [action.service]: action.phase === "compensate" ? "compensated" : action.ok ? "committed" : "failed",
  };
  const next = { ...lane, services: locals, last: action };
  const remaining = standing(next).length;
  let order: OrderStatus;
  if (action.phase === "compensate") order = remaining === 0 ? "cancelled" : "compensating";
  else if (action.ok) order = action.service === "shipment" ? "confirmed" : "pending";
  else order = withSaga ? (remaining === 0 ? "cancelled" : "compensating") : "failed";
  return {
    ...next, order,
    compensations: lane.compensations + Number(action.phase === "compensate"),
    log: [...lane.log, action.event],
  };
}

export const sagaModel: StepModel<SagaConfig, SagaState> = {
  initial: ({ fail }) => ({ step: 0, total: sagaPlan(fail).length, plain: emptyLane(), saga: emptyLane() }),
  isComplete: state => state.step >= state.total,
  advance(previous, { fail }) {
    if (previous.step >= previous.total) return previous;
    const index = previous.step;
    return {
      step: index + 1,
      total: previous.total,
      plain: apply(previous.plain, planFor("plain", fail)[index], false),
      saga: apply(previous.saga, planFor("saga", fail)[index], true),
    };
  },
};
