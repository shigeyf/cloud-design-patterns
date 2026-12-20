import type { StepModel } from "../../simulation/useSimulation";

export type ChoreographyScenario = "normal" | "outage" | "newParticipant";
export type ChoreographySettings = { orders: number; duration: number; outage: number };
export type ChoreographyConfig = { scenario: ChoreographyScenario; settings: Readonly<ChoreographySettings> };

export const defaultChoreographySettings: Readonly<ChoreographySettings> = { orders: 4, duration: 1, outage: 3 };

export const outageStart = 3;
export const notificationAddedAt = 3;

export type Stage = "payment" | "inventory" | "shipping";
export type ServiceId = "order" | Stage | "notification";
export type EventName = "OrderPlaced" | "PaymentCompleted" | "StockReserved" | "OrderShipped";
export type LogKind = EventName | "held";

export const stages: readonly Stage[] = ["payment", "inventory", "shipping"];
export const eventSource: Record<EventName, ServiceId> = {
  OrderPlaced: "order", PaymentCompleted: "payment", StockReserved: "inventory", OrderShipped: "shipping",
};
const nextStage: Record<Stage, Stage | null> = { payment: "inventory", inventory: "shipping", shipping: null };
const eventOnEntry: Record<Stage, EventName> = { payment: "OrderPlaced", inventory: "PaymentCompleted", shipping: "StockReserved" };

export type OrderStatus = "working" | "waiting" | "stopped" | "done";
export type Order = {
  id: number;
  stage: Stage;
  progress: number;
  status: OrderStatus;
  placedAt: number;
  doneAt: number | null;
};

export type LogEntry = { step: number; order: number; kind: LogKind; target: ServiceId | null };

type ByStage = Record<Stage, number>;
export type StepFlow = {
  placed: number;
  entered: ByStage;
  replied: ByStage;
  failed: number;
  notified: number;
};

export type LaneState = {
  orders: readonly Order[];
  completed: number;
  stopped: number;
  waiting: number;
  totalSteps: number;
  messages: number;
  changed: number;
  notified: number;
  flow: StepFlow;
  log: readonly LogEntry[];
};

export type ChoreographyState = {
  step: number;
  finished: boolean;
  orchestrated: LaneState;
  choreographed: LaneState;
};

type Mode = "orchestrated" | "choreographed";

const emptyByStage = (): ByStage => ({ payment: 0, inventory: 0, shipping: 0 });

function emptyLane(): LaneState {
  return {
    orders: [], completed: 0, stopped: 0, waiting: 0, totalSteps: 0, messages: 0, changed: 0, notified: 0,
    flow: { placed: 0, entered: emptyByStage(), replied: emptyByStage(), failed: 0, notified: 0 },
    log: [],
  };
}

export function inventoryDown(step: number, { scenario, settings }: ChoreographyConfig) {
  return scenario === "outage" && step >= outageStart && step < outageStart + settings.outage;
}

export function notificationActive(step: number, { scenario }: ChoreographyConfig) {
  return scenario === "newParticipant" && step >= notificationAddedAt;
}

function advanceLane(lane: LaneState, step: number, config: ChoreographyConfig, mode: Mode): LaneState {
  const { duration, orders: orderCount } = config.settings;
  const orchestrated = mode === "orchestrated";
  const flow: StepFlow = { placed: 0, entered: emptyByStage(), replied: emptyByStage(), failed: 0, notified: 0 };
  const log: LogEntry[] = [];
  let { messages, totalSteps, completed, notified } = lane;
  const down = inventoryDown(step, config);

  const enter = (order: Order, stage: Stage) => {
    flow.entered[stage]++;
    messages++;
    if (!orchestrated) log.push({ step, order: order.id, kind: eventOnEntry[stage], target: stage });
  };

  const orders = lane.orders.map((order): Order => {
    if (order.status === "done" || order.status === "stopped") return order;
    if (order.stage === "inventory" && down) {
      if (orchestrated) {
        flow.failed++;
        return { ...order, status: "stopped" };
      }
      if (order.status !== "waiting") log.push({ step, order: order.id, kind: "held", target: "inventory" });
      return { ...order, status: "waiting" };
    }
    const progress = order.progress + 1;
    if (progress < duration) return { ...order, progress, status: "working" };

    flow.replied[order.stage]++;
    if (orchestrated) messages++;
    const next = nextStage[order.stage];
    if (next) {
      enter(order, next);
      return { ...order, stage: next, progress: 0, status: "working" };
    }
    completed++;
    totalSteps += step - order.placedAt;
    const withNotification = notificationActive(step, config);
    if (withNotification) {
      notified++;
      flow.notified++;
      if (orchestrated) messages += 2;
    }
    if (!orchestrated) {
      messages++;
      log.push({ step, order: order.id, kind: "OrderShipped", target: withNotification ? "notification" : null });
    }
    return { ...order, progress, status: "done", doneAt: step };
  });

  if (step <= orderCount) {
    const placed: Order = { id: step, stage: "payment", progress: 0, status: "working", placedAt: step, doneAt: null };
    flow.placed++;
    if (orchestrated) messages++;
    enter(placed, "payment");
    orders.push(placed);
  }

  const changed = orchestrated && config.scenario === "newParticipant" && step >= notificationAddedAt ? 1 : 0;
  return {
    orders, completed, totalSteps, messages, changed, notified, flow,
    stopped: orders.filter(order => order.status === "stopped").length,
    waiting: orders.filter(order => order.status === "waiting").length,
    log: [...lane.log, ...log],
  };
}

const isActive = (lane: LaneState) => lane.orders.some(order => order.status === "working" || order.status === "waiting");

export const choreographyModel: StepModel<ChoreographyConfig, ChoreographyState> = {
  initial: () => ({ step: 0, finished: false, orchestrated: emptyLane(), choreographed: emptyLane() }),
  advance(previous, config) {
    const step = previous.step + 1;
    const orchestrated = advanceLane(previous.orchestrated, step, config, "orchestrated");
    const choreographed = advanceLane(previous.choreographed, step, config, "choreographed");
    const settled = step >= config.settings.orders && !isActive(orchestrated) && !isActive(choreographed)
      && (config.scenario !== "newParticipant" || step >= notificationAddedAt);
    return { step, finished: settled, orchestrated, choreographed };
  },
  isComplete: state => state.finished,
};
