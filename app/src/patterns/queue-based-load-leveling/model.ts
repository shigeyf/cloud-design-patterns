import type { StepModel } from "../../simulation/useSimulation";

export type QueueSettings = {
  normal: number;
  burst: number;
  sustained: number;
  capacity: number;
  processing: number;
};

export const defaultQueueSettings: Readonly<QueueSettings> = {
  normal: 2, burst: 9, sustained: 5, capacity: 8, processing: 3,
};

export type QueueScenario = "burst" | "sustained";
export type QueueConfig = { scenario: QueueScenario; settings: Readonly<QueueSettings> };

export const firstBurst = 4;
export const recurringBurstStart = 15;
export const burstInterval = 10;
export const queueDepthWindow = 12;

export type QueueDepthSample = { step: number; depth: number };

export type QueueLane = {
  waiting: readonly number[];
  completed: number;
  rejected: number;
  completedWait: number;
  totalCompleted: number;
  totalRejected: number;
  totalCompletedWait: number;
};

export type QueueState = {
  step: number;
  arrivals: number;
  totalArrivals: number;
  direct: QueueLane;
  buffered: QueueLane;
  depthTrace: readonly QueueDepthSample[];
};

function emptyLane(): QueueLane {
  return {
    waiting: [], completed: 0, rejected: 0, completedWait: 0,
    totalCompleted: 0, totalRejected: 0, totalCompletedWait: 0,
  };
}

function process(lane: QueueLane, incoming: readonly number[], step: number, processing: number, capacity: number): QueueLane {
  // Each number is the request's arrival step. Older requests get first use of the available slots.
  const pending = lane.waiting.concat(incoming);
  const completed = Math.min(processing, pending.length);
  const completedWait = pending.slice(0, completed).reduce((sum, arrival) => sum + step - arrival, 0);
  const waiting = pending.slice(completed, completed + capacity);
  const rejected = pending.length - completed - waiting.length;
  return {
    waiting,
    completed,
    rejected,
    completedWait,
    totalCompleted: lane.totalCompleted + completed,
    totalRejected: lane.totalRejected + rejected,
    totalCompletedWait: lane.totalCompletedWait + completedWait,
  };
}

function arrivalsAt(step: number, { scenario, settings }: QueueConfig) {
  if (scenario === "sustained") return step < firstBurst ? settings.normal : settings.sustained;
  const recurring = step >= recurringBurstStart && (step - recurringBurstStart) % burstInterval === 0;
  return step === firstBurst || recurring ? settings.burst : settings.normal;
}

export const queueModel: StepModel<QueueConfig, QueueState> = {
  initial: () => ({
    step: 0, arrivals: 0, totalArrivals: 0, direct: emptyLane(), buffered: emptyLane(), depthTrace: [],
  }),
  advance(previous, config) {
    const step = previous.step + 1;
    const arrivals = arrivalsAt(step, config);
    const incoming = Array.from({ length: arrivals }, () => step);
    const { capacity, processing } = config.settings;
    const buffered = process(previous.buffered, incoming, step, processing, capacity);
    return {
      step, arrivals, totalArrivals: previous.totalArrivals + arrivals,
      direct: process(previous.direct, incoming, step, processing, 0),
      buffered,
      depthTrace: [...previous.depthTrace, { step, depth: buffered.waiting.length }].slice(-queueDepthWindow),
    };
  },
};
