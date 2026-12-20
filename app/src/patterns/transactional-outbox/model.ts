import type { StepModel } from "../../simulation/useSimulation";

export type Scenario = "crash" | "broker" | "duplicate";
export type Consumer = "idempotent" | "plain";
export type OutboxConfig = { scenario: Scenario; consumer: Consumer };
export const defaultOutboxConfig: OutboxConfig = { scenario: "crash", consumer: "plain" };

// app-crash: the service dies after its DB commit. broker-down: the broker rejects messages during the step.
// relay-crash: the relay publishes, then dies before it records the messages as sent.
export type Fault = "app-crash" | "broker-down" | "relay-crash";
export type ScriptStep = { order: number | null; fault: Fault | null };

const place = (order: number, fault: Fault | null = null): ScriptStep => ({ order, fault });
const idle: ScriptStep = { order: null, fault: null };

export const scripts: Record<Scenario, readonly ScriptStep[]> = {
  crash: [place(1), place(2, "app-crash"), place(3)],
  broker: [place(1), place(2, "broker-down"), place(3, "broker-down"), idle],
  duplicate: [place(1), place(2, "relay-crash"), place(3)],
};

export type Lane = {
  committed: readonly number[];
  pending: readonly number[];
  broker: readonly number[];
  processed: readonly number[];
};

export type DualStep = "none" | "sent" | "crashed" | "failed";
export type RelayStep = "idle" | "published" | "unmarked" | "blocked";
export type LastStep = {
  step: ScriptStep;
  dual: DualStep;
  outbox: { appCrashed: boolean; relay: RelayStep; sent: readonly number[]; redelivered: readonly number[] };
};

export type OutboxState = {
  step: number;
  total: number;
  dual: Lane;
  outbox: Lane;
  last: LastStep | null;
};

const emptyLane: Lane = { committed: [], pending: [], broker: [], processed: [] };

const unique = (orders: readonly number[]) => new Set(orders).size;
export const downstreamOrders = (lane: Lane) => unique(lane.processed);
export const duplicateEffects = (lane: Lane) => lane.processed.length - unique(lane.processed);
export const lostEvents = (lane: Lane) =>
  lane.committed.filter(order => !lane.broker.includes(order) && !lane.pending.includes(order)).length;

function deliver(lane: Lane, orders: readonly number[], consumer: Consumer): Lane {
  const processed = [...lane.processed];
  for (const order of orders) {
    if (consumer === "plain" || !processed.includes(order)) processed.push(order);
  }
  return { ...lane, broker: [...lane.broker, ...orders], processed };
}

function advanceDual(lane: Lane, { order, fault }: ScriptStep, consumer: Consumer): [Lane, DualStep] {
  if (order === null) return [lane, "none"];
  const committed = { ...lane, committed: [...lane.committed, order] };
  if (fault === "app-crash") return [committed, "crashed"];
  if (fault === "broker-down") return [committed, "failed"];
  return [deliver(committed, [order], consumer), "sent"];
}

function advanceOutbox(lane: Lane, { order, fault }: ScriptStep, consumer: Consumer): [Lane, LastStep["outbox"]] {
  // State change and outbox record are committed together, so an app crash cannot separate them.
  const stored: Lane = order === null ? lane
    : { ...lane, committed: [...lane.committed, order], pending: [...lane.pending, order] };
  const appCrashed = fault === "app-crash" && order !== null;
  if (stored.pending.length === 0) return [stored, { appCrashed, relay: "idle", sent: [], redelivered: [] }];
  if (fault === "broker-down") return [stored, { appCrashed, relay: "blocked", sent: [], redelivered: [] }];
  const sent = stored.pending;
  const redelivered = sent.filter(item => stored.broker.includes(item));
  const delivered = deliver(stored, sent, consumer);
  const unmarked = fault === "relay-crash";
  return [
    { ...delivered, pending: unmarked ? stored.pending : [] },
    { appCrashed, relay: unmarked ? "unmarked" : "published", sent, redelivered },
  ];
}

export const outboxModel: StepModel<OutboxConfig, OutboxState> = {
  initial: ({ scenario }) => ({ step: 0, total: scripts[scenario].length, dual: emptyLane, outbox: emptyLane, last: null }),
  isComplete: state => state.step >= state.total,
  advance(previous, { scenario, consumer }) {
    const step = scripts[scenario][previous.step];
    if (!step) return previous;
    const [dual, dualStep] = advanceDual(previous.dual, step, consumer);
    const [outbox, outboxStep] = advanceOutbox(previous.outbox, step, consumer);
    return {
      step: previous.step + 1, total: previous.total, dual, outbox,
      last: { step, dual: dualStep, outbox: outboxStep },
    };
  },
};
