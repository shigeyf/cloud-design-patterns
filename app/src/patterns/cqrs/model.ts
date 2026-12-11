import type { StepModel } from "../../simulation/useSimulation";

export type Scenario = "readHeavy" | "writeBurst" | "readAfterWrite";
export type CqrsConfig = { scenario: Scenario; lag: number; capacity: number };
export const defaultCqrsConfig: CqrsConfig = { scenario: "readHeavy", lag: 2, capacity: 4 };

export type Arrival = { reads: number; writes: number };

const quiet: Arrival = { reads: 0, writes: 0 };

export const scripts: Record<Scenario, readonly Arrival[]> = {
  readHeavy: [
    { reads: 4, writes: 1 }, { reads: 4, writes: 1 }, { reads: 4, writes: 1 }, { reads: 4, writes: 1 }, quiet, quiet,
  ],
  writeBurst: [
    { reads: 2, writes: 1 }, { reads: 2, writes: 5 }, { reads: 2, writes: 1 }, { reads: 2, writes: 0 }, { reads: 2, writes: 0 }, { reads: 2, writes: 0 },
  ],
  readAfterWrite: [
    { reads: 1, writes: 1 }, { reads: 1, writes: 0 }, { reads: 1, writes: 0 }, { reads: 1, writes: 1 },
    { reads: 1, writes: 0 }, { reads: 1, writes: 0 }, { reads: 1, writes: 0 },
  ],
};

export type Request = { kind: "read" | "write"; arrived: number };

export type Metrics = {
  reads: number;
  writes: number;
  readWait: number;
  writeWait: number;
  stale: number;
  behind: number;
  peakWaiting: number;
};

export type Tick = {
  arrivedReads: number;
  arrivedWrites: number;
  doneReads: number;
  doneWrites: number;
  staleReads: number;
  projected: number;
};

export type Lane = {
  /** Shared queue for the single model, command queue for the split model. */
  queue: readonly Request[];
  readQueue: readonly Request[];
  committed: number;
  /** Version visible to queries. Always equals `committed` for the single model. */
  visible: number;
  /** Commit steps of changes the projection has not applied yet. */
  pending: readonly number[];
  metrics: Metrics;
  tick: Tick;
};

export type CqrsState = { step: number; total: number; single: Lane; split: Lane };

const emptyMetrics = (): Metrics => ({ reads: 0, writes: 0, readWait: 0, writeWait: 0, stale: 0, behind: 0, peakWaiting: 0 });
const emptyTick = (): Tick => ({ arrivedReads: 0, arrivedWrites: 0, doneReads: 0, doneWrites: 0, staleReads: 0, projected: 0 });
const emptyLane = (): Lane => ({ queue: [], readQueue: [], committed: 0, visible: 0, pending: [], metrics: emptyMetrics(), tick: emptyTick() });

const requests = (kind: Request["kind"], count: number, arrived: number): Request[] =>
  Array.from({ length: count }, () => ({ kind, arrived }));

function record(metrics: Metrics, request: Request, step: number, behind: number): Metrics {
  const wait = step - request.arrived;
  return request.kind === "write"
    ? { ...metrics, writes: metrics.writes + 1, writeWait: Math.max(metrics.writeWait, wait) }
    : {
      ...metrics,
      reads: metrics.reads + 1,
      readWait: Math.max(metrics.readWait, wait),
      stale: metrics.stale + Number(behind > 0),
      behind: Math.max(metrics.behind, behind),
    };
}

export function waitingCounts(lane: Lane) {
  const commands = lane.queue.filter(request => request.kind === "write").length;
  return { commands, queries: lane.queue.length - commands + lane.readQueue.length };
}

const count = (served: readonly Request[], kind: Request["kind"]) => served.filter(request => request.kind === kind).length;

/** One store serves commands and queries from a single first-come queue. */
function advanceSingle(previous: Lane, step: number, { reads, writes }: Arrival, capacity: number): Lane {
  const queue = [...previous.queue, ...requests("write", writes, step), ...requests("read", reads, step)];
  const served = queue.slice(0, capacity);
  const waiting = queue.slice(capacity);
  let committed = previous.committed;
  let metrics = previous.metrics;
  for (const request of served) {
    if (request.kind === "write") committed += 1;
    metrics = record(metrics, request, step, 0);
  }
  return {
    queue: waiting, readQueue: [], committed, visible: committed, pending: [],
    metrics: { ...metrics, peakWaiting: Math.max(metrics.peakWaiting, waiting.length) },
    tick: {
      arrivedReads: reads, arrivedWrites: writes,
      doneReads: count(served, "read"), doneWrites: count(served, "write"), staleReads: 0, projected: 0,
    },
  };
}

/** Commands hit the write store; queries hit a read model that the projection updates `lag` steps after each commit. */
function advanceSplit(previous: Lane, step: number, { reads, writes }: Arrival, capacity: number, lag: number): Lane {
  const commandQueue = [...previous.queue, ...requests("write", writes, step)];
  const commands = commandQueue.slice(0, capacity);
  const waitingCommands = commandQueue.slice(capacity);
  const committed = previous.committed + commands.length;

  const pending = [...previous.pending, ...commands.map(() => step)];
  const projected = pending.filter(committedAt => committedAt + lag <= step).length;
  const visible = previous.visible + projected;

  const readQueue = [...previous.readQueue, ...requests("read", reads, step)];
  const answered = readQueue.slice(0, capacity);
  const waitingReads = readQueue.slice(capacity);
  const behind = committed - visible;

  let metrics = previous.metrics;
  for (const request of commands) metrics = record(metrics, request, step, 0);
  for (const request of answered) metrics = record(metrics, request, step, behind);
  return {
    queue: waitingCommands, readQueue: waitingReads, committed, visible, pending: pending.slice(projected),
    metrics: { ...metrics, peakWaiting: Math.max(metrics.peakWaiting, waitingCommands.length + waitingReads.length) },
    tick: {
      arrivedReads: reads, arrivedWrites: writes,
      doneReads: answered.length, doneWrites: commands.length, staleReads: behind > 0 ? answered.length : 0, projected,
    },
  };
}

export const cqrsModel: StepModel<CqrsConfig, CqrsState> = {
  initial: ({ scenario }) => ({ step: 0, total: scripts[scenario].length, single: emptyLane(), split: emptyLane() }),
  isComplete: state => state.step >= state.total,
  advance(previous, { scenario, lag, capacity }) {
    const arrival = scripts[scenario][previous.step];
    if (!arrival) return previous;
    const step = previous.step + 1;
    return {
      step,
      total: previous.total,
      single: advanceSingle(previous.single, step, arrival, capacity),
      split: advanceSplit(previous.split, step, arrival, capacity, lag),
    };
  },
};
