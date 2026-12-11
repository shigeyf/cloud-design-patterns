import type { StepModel } from "../../simulation/useSimulation";

export type ConvoyScenario = "interleaved" | "slowMessage" | "consumerFailure";
export type ConvoyBaseline = "competing" | "single";
export type LaneMode = "competing" | "single" | "sessions";

export type ConvoySettings = {
  groups: number;
  consumers: number;
  problemSteps: number;
};

export type ConvoyConfig = { scenario: ConvoyScenario; baseline: ConvoyBaseline; settings: Readonly<ConvoySettings> };

export const defaultConvoySettings: Readonly<ConvoySettings> = { groups: 3, consumers: 4, problemSteps: 4 };

// Each group is an order whose three messages must be processed as Create -> Pay -> Ship.
export const messagesPerGroup = 3;
export const baseDuration = 2;

export type ConsumerState = {
  message: number | null;
  remaining: number;
  group: number | null;
  downUntil: number;
  started: boolean;
  settled: number | null;
  crashed: boolean;
};

export type Unsettled = { message: number; releaseAt: number; consumer: number };

export type LaneState = {
  consumers: readonly ConsumerState[];
  done: readonly boolean[];
  outOfOrder: readonly boolean[];
  attempted: readonly boolean[];
  unsettled: Unsettled | null;
  violations: number;
  duplicates: number;
  busy: number;
  crashed: boolean;
  finishedAt: number | null;
};

export type ConvoyState = { step: number; baseline: LaneState; sessions: LaneState };

export const messageCount = (groups: number) => groups * messagesPerGroup;
export const messageIndex = (groups: number, group: number, seq: number) => seq * groups + group;
export const groupLetter = (group: number) => String.fromCharCode(65 + group);
export const groupOf = (groups: number, message: number) => message % groups;
export const seqOf = (groups: number, message: number) => Math.floor(message / groups);

// The problem always hits group 0's second message (Pay).
export const problemMessage = (groups: number) => messageIndex(groups, 0, 1);

export function messageDuration({ scenario, settings }: ConvoyConfig, message: number) {
  return scenario === "slowMessage" && message === problemMessage(settings.groups) ? settings.problemSteps : baseDuration;
}

export const laneConsumers = (config: ConvoyConfig, mode: LaneMode) => mode === "single" ? 1 : config.settings.consumers;

export const completedCount = (lane: LaneState) => lane.done.filter(Boolean).length;

export const pendingMessages = (lane: LaneState) =>
  lane.done.flatMap((done, message) =>
    done || lane.unsettled?.message === message || lane.consumers.some(consumer => consumer.message === message) ? [] : [message]);
export const groupProgress = (lane: LaneState, groups: number) =>
  Array.from({ length: groups }, (_, group) =>
    Array.from({ length: messagesPerGroup }, (_, seq) => lane.done[messageIndex(groups, group, seq)]).filter(Boolean).length);

export function utilization(lane: LaneState, step: number) {
  const elapsed = lane.finishedAt ?? step;
  return elapsed === 0 ? 0 : lane.busy / (lane.consumers.length * elapsed);
}

function emptyLane(consumers: number, total: number): LaneState {
  return {
    consumers: Array.from({ length: consumers }, () => ({ message: null, remaining: 0, group: null, downUntil: 0, started: false, settled: null, crashed: false })),
    done: Array(total).fill(false),
    outOfOrder: Array(total).fill(false),
    attempted: Array(total).fill(false),
    unsettled: null,
    violations: 0,
    duplicates: 0,
    busy: 0,
    crashed: false,
    finishedAt: null,
  };
}

function advanceLane(previous: LaneState, mode: LaneMode, config: ConvoyConfig, step: number): LaneState {
  const { groups, problemSteps } = config.settings;
  const consumers = previous.consumers.map((consumer): ConsumerState => ({ ...consumer, started: false, settled: null, crashed: false }));
  if (previous.finishedAt !== null) return { ...previous, consumers };

  const done = [...previous.done];
  const outOfOrder = [...previous.outOfOrder];
  const attempted = [...previous.attempted];
  let { unsettled, violations, duplicates, busy, crashed } = previous;

  if (unsettled && step >= unsettled.releaseAt) {
    // The lock expired: the message is deliverable again and the session is free.
    if (mode === "sessions") consumers[unsettled.consumer].group = null;
    unsettled = null;
  }

  const firstUndone = (group: number) => {
    const seq = Array.from({ length: messagesPerGroup }, (_, index) => index).find(index => !done[messageIndex(groups, group, index)]);
    return seq === undefined ? undefined : messageIndex(groups, group, seq);
  };
  const available = (message: number) =>
    !done[message] && unsettled?.message !== message && !consumers.some(consumer => consumer.message === message);

  const nextFor = (consumer: ConsumerState) => {
    if (mode !== "sessions") return Array.from({ length: done.length }, (_, message) => message).find(available);
    const locked = (group: number) => consumers.some(other => other !== consumer && other.group === group);
    if (consumer.group !== null) {
      const next = firstUndone(consumer.group);
      if (next !== undefined) return available(next) ? next : undefined;
      consumer.group = null;
    }
    const group = Array.from({ length: groups }, (_, index) => index).find(index => !locked(index) && firstUndone(index) !== undefined);
    if (group === undefined) return undefined;
    consumer.group = group;
    return firstUndone(group);
  };

  consumers.forEach(consumer => {
    if (consumer.message !== null || step < consumer.downUntil) return;
    const message = nextFor(consumer);
    if (message === undefined) return;
    const seq = seqOf(groups, message);
    if (seq > 0 && !done[messageIndex(groups, groupOf(groups, message), seq - 1)]) {
      violations += 1;
      outOfOrder[message] = true;
    }
    if (attempted[message]) duplicates += 1;
    attempted[message] = true;
    consumer.message = message;
    consumer.remaining = messageDuration(config, message);
    consumer.started = true;
  });

  consumers.forEach((consumer, index) => {
    if (consumer.message === null) return;
    busy += 1;
    consumer.remaining -= 1;
    if (consumer.remaining > 0) return;
    const message = consumer.message;
    consumer.message = null;
    if (config.scenario === "consumerFailure" && message === problemMessage(groups) && !crashed) {
      // The consumer dies after processing but before settling, so the message is delivered again.
      crashed = true;
      unsettled = { message, releaseAt: step + problemSteps, consumer: index };
      consumer.crashed = true;
      consumer.downUntil = step + problemSteps + 1;
      return;
    }
    done[message] = true;
    consumer.settled = message;
    if (mode === "sessions" && consumer.group !== null && firstUndone(consumer.group) === undefined) consumer.group = null;
  });

  const finished = done.every(Boolean);
  return { consumers, done, outOfOrder, attempted, unsettled, violations, duplicates, busy, crashed, finishedAt: finished ? step : null };
}

export const convoyModel: StepModel<ConvoyConfig, ConvoyState> = {
  initial: config => {
    const total = messageCount(config.settings.groups);
    return {
      step: 0,
      baseline: emptyLane(laneConsumers(config, config.baseline), total),
      sessions: emptyLane(laneConsumers(config, "sessions"), total),
    };
  },
  advance(previous, config) {
    const step = previous.step + 1;
    return {
      step,
      baseline: advanceLane(previous.baseline, config.baseline, config, step),
      sessions: advanceLane(previous.sessions, "sessions", config, step),
    };
  },
  isComplete: state => state.baseline.finishedAt !== null && state.sessions.finishedAt !== null,
};
