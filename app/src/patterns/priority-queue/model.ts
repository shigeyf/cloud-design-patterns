import type { StepModel } from "../../simulation/useSimulation";

export const priorities = ["high", "normal", "low"] as const;
export type Priority = (typeof priorities)[number];

export type PrioritySettings = {
  workers: number;
  urgent: number;
  aging: number;
};

export const defaultPrioritySettings: Readonly<PrioritySettings> = { workers: 3, urgent: 3, aging: 5 };

export type PriorityScenario = "backlog" | "surge" | "aging";
export type PriorityConfig = { scenario: PriorityScenario; settings: Readonly<PrioritySettings> };

export const backlogSize = 18;
export const urgentArrivalStep = 2;
export const surgeLength = 10;

export type Message = { id: number; priority: Priority; arrivedAt: number };
export type ClassStats = { completed: number; totalWait: number; maxWait: number };

export type PriorityLane = {
  waiting: readonly Message[];
  served: readonly Message[];
  stats: Readonly<Record<Priority, ClassStats>>;
};

export type PriorityState = {
  step: number;
  arrived: readonly Message[];
  nextId: number;
  fifo: PriorityLane;
  prioritized: PriorityLane;
};

const rank: Readonly<Record<Priority, number>> = { high: 0, normal: 1, low: 2 };

function emptyStats(): Record<Priority, ClassStats> {
  return {
    high: { completed: 0, totalWait: 0, maxWait: 0 },
    normal: { completed: 0, totalWait: 0, maxWait: 0 },
    low: { completed: 0, totalWait: 0, maxWait: 0 },
  };
}

function emptyLane(): PriorityLane {
  return { waiting: [], served: [], stats: emptyStats() };
}

// Aging only applies to the aging scenario; 0 means the lane never promotes waiting messages.
export function agingThreshold({ scenario, settings }: PriorityConfig) {
  return scenario === "aging" ? settings.aging : 0;
}

function repeat(priority: Priority, count: number): Priority[] {
  return Array.from({ length: count }, () => priority);
}

export function arrivalsAt(step: number, { scenario, settings }: PriorityConfig): Priority[] {
  if (scenario === "backlog") {
    if (step === 1) return Array.from({ length: backlogSize }, (_, index): Priority => index % 3 === 0 ? "normal" : "low");
    return step === urgentArrivalStep ? repeat("high", settings.urgent) : [];
  }
  if (step > surgeLength) return [];
  return ["low", "normal", ...repeat("high", settings.urgent)];
}

function effectiveRank(message: Message, step: number, aging: number) {
  return aging > 0 && step - message.arrivedAt >= aging ? 0 : rank[message.priority];
}

function takeByPriority(waiting: readonly Message[], step: number, workers: number, aging: number) {
  const ordered = [...waiting].sort((a, b) =>
    effectiveRank(a, step, aging) - effectiveRank(b, step, aging) || a.arrivedAt - b.arrivedAt || a.id - b.id);
  return ordered.slice(0, workers);
}

function serve(lane: PriorityLane, incoming: readonly Message[], step: number, picked: (waiting: readonly Message[]) => readonly Message[]): PriorityLane {
  const waiting = lane.waiting.concat(incoming);
  const served = picked(waiting);
  const done = new Set(served.map(message => message.id));
  const stats = { ...lane.stats };
  for (const { priority, arrivedAt } of served) {
    const wait = step - arrivedAt;
    const current = stats[priority];
    stats[priority] = {
      completed: current.completed + 1,
      totalWait: current.totalWait + wait,
      maxWait: Math.max(current.maxWait, wait),
    };
  }
  return { waiting: waiting.filter(message => !done.has(message.id)), served, stats };
}

export function queued(lane: PriorityLane, priority: Priority) {
  return lane.waiting.filter(message => message.priority === priority).length;
}

export function countByPriority(messages: readonly Message[]): Record<Priority, number> {
  const counts: Record<Priority, number> = { high: 0, normal: 0, low: 0 };
  for (const { priority } of messages) counts[priority] += 1;
  return counts;
}

export function oldestWaiting(lane: PriorityLane, priority: Priority, step: number) {
  return lane.waiting.reduce(
    (oldest, message) => message.priority === priority ? Math.max(oldest, step - message.arrivedAt) : oldest, 0);
}

export function averageWait({ completed, totalWait }: ClassStats) {
  return completed === 0 ? null : totalWait / completed;
}

// Includes messages that are still waiting, so starvation shows up before the message is finally served.
export function longestWait(lane: PriorityLane, priority: Priority, step: number) {
  return Math.max(lane.stats[priority].maxWait, oldestWaiting(lane, priority, step));
}

export const priorityModel: StepModel<PriorityConfig, PriorityState> = {
  initial: () => ({ step: 0, arrived: [], nextId: 0, fifo: emptyLane(), prioritized: emptyLane() }),
  advance(previous, config) {
    const step = previous.step + 1;
    const arrived = arrivalsAt(step, config).map((priority, index): Message => ({
      id: previous.nextId + index, priority, arrivedAt: step,
    }));
    const { workers } = config.settings;
    const aging = agingThreshold(config);
    return {
      step, arrived, nextId: previous.nextId + arrived.length,
      fifo: serve(previous.fifo, arrived, step, waiting => waiting.slice(0, workers)),
      prioritized: serve(previous.prioritized, arrived, step, waiting => takeByPriority(waiting, step, workers, aging)),
    };
  },
};
