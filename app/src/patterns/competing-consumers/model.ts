import type { StepModel } from "../../simulation/useSimulation";

export type ConsumerScenario = "scale" | "crash";
export type ConsumerSettings = { consumers: number; arrivals: number; work: number };
export type ConsumerConfig = { scenario: ConsumerScenario; settings: Readonly<ConsumerSettings> };

export const defaultConsumerSettings: Readonly<ConsumerSettings> = { consumers: 4, arrivals: 2, work: 2 };

// Messages arrive for the first `arrivalWindow` steps, then the backlog drains.
export const arrivalWindow = 6;
// The first consumer crashes at the first step (>= crashAfter) in which it holds a message.
export const crashAfter = 4;
export const downSteps = 8;
// A message held by a crashed consumer returns to the queue when its lock expires.
export const lockSteps = 3;

export type Message = { id: number; deliveries: number };
export type Consumer = {
  status: "idle" | "busy" | "down";
  message: Message | null;
  doneAt: number;
  lockUntil: number;
  returnAt: number;
};
export type Lane = {
  queue: readonly Message[];
  consumers: readonly Consumer[];
  completed: number;
  handled: readonly number[];
  redelivered: number;
  crashed: boolean;
  arrived: number;
  claimed: readonly number[];
  finished: readonly { consumer: number; id: number }[];
  returned: number;
  crashedNow: boolean;
};
export type ConsumerState = { step: number; single: Lane; group: Lane };

const idle = (): Consumer => ({ status: "idle", message: null, doneAt: 0, lockUntil: 0, returnAt: 0 });

function emptyLane(consumers: number): Lane {
  return {
    queue: [], consumers: Array.from({ length: consumers }, idle), completed: 0,
    handled: Array.from({ length: consumers }, () => 0), redelivered: 0, crashed: false,
    arrived: 0, claimed: [], finished: [], returned: 0, crashedNow: false,
  };
}

export const inFlight = (lane: Lane) => lane.consumers.filter(({ message }) => message).length;
export const remaining = (lane: Lane) => lane.queue.length + inFlight(lane);

function stepLane(previous: Lane, step: number, { scenario, settings }: ConsumerConfig): Lane {
  const { arrivals, work } = settings;
  const queue = [...previous.queue];
  const arrived = step <= arrivalWindow ? arrivals : 0;
  for (let index = 0; index < arrived; index++) queue.push({ id: (step - 1) * arrivals + index + 1, deliveries: 0 });

  const consumers = [...previous.consumers];
  const handled = [...previous.handled];
  let { crashed, redelivered, completed } = previous;
  let crashedNow = false;
  let returned = 0;

  if (scenario === "crash" && !crashed && step >= crashAfter && consumers[0].status === "busy") {
    consumers[0] = { ...consumers[0], status: "down", lockUntil: step + lockSteps, returnAt: step + downSteps };
    crashed = true;
    crashedNow = true;
  }

  consumers.forEach((consumer, index) => {
    if (consumer.status !== "down") return;
    let next = consumer;
    if (next.message && step >= next.lockUntil) {
      queue.unshift(next.message);
      next = { ...next, message: null };
      returned++;
    }
    consumers[index] = step >= next.returnAt ? idle() : next;
  });

  const claimed: number[] = [];
  consumers.forEach((consumer, index) => {
    const message = consumer.status === "idle" ? queue.shift() : undefined;
    if (!message) return;
    if (message.deliveries > 0) redelivered++;
    consumers[index] = { ...idle(), status: "busy", message: { ...message, deliveries: message.deliveries + 1 }, doneAt: step + work - 1 };
    claimed.push(index);
  });

  const finished: { consumer: number; id: number }[] = [];
  consumers.forEach(({ status, message, doneAt }, index) => {
    if (status !== "busy" || !message || doneAt > step) return;
    finished.push({ consumer: index, id: message.id });
    handled[index]++;
    completed++;
    consumers[index] = idle();
  });

  return { queue, consumers, completed, handled, redelivered, crashed, arrived, claimed, finished, returned, crashedNow };
}

export const consumerModel: StepModel<ConsumerConfig, ConsumerState> = {
  initial: ({ settings }) => ({ step: 0, single: emptyLane(1), group: emptyLane(settings.consumers) }),
  isComplete: ({ step, group }) => step >= arrivalWindow && remaining(group) === 0,
  advance(previous, config) {
    const step = previous.step + 1;
    return { step, single: stepLane(previous.single, step, config), group: stepLane(previous.group, step, config) };
  },
};
