import type { StepModel } from "../../simulation/useSimulation";

export type PubSubScenario = "steady" | "slow" | "add";
export type PubSubSettings = { subscribers: number; events: number };
export type PubSubConfig = { scenario: PubSubScenario; settings: Readonly<PubSubSettings> };

export const defaultPubSubSettings: Readonly<PubSubSettings> = { subscribers: 3, events: 2 };

// Events are published during the first `publishWindow` steps; the topic then drains.
export const publishWindow = 8;
// Subscriber 1 is unavailable from `downFrom` to `downTo` (inclusive) in the "slow" scenario.
export const downFrom = 3;
export const downTo = 6;
// In the "add" scenario one more subscriber is wanted from `joinStep`. A direct publisher must be changed
// and redeployed first, which takes `redeploySteps` steps; a topic only needs a new subscription.
export const joinStep = 4;
export const redeploySteps = 2;
// Messages one subscription's consumer can take per step.
export const consumeRate = 4;

export type SubscriberStatus = "up" | "down" | "absent" | "pending";
export type Subscriber = {
  status: SubscriberStatus;
  delivered: number;
  lost: number;
  backlog: number;
  deliveredNow: number;
  lostNow: number;
};
export type PubSubLane = {
  subscribers: readonly Subscriber[];
  published: number;
  calls: number;
  callsNow: number;
  changes: number;
};
export type PubSubState = { step: number; published: number; direct: PubSubLane; topic: PubSubLane };

export const subscriberCount = ({ scenario, settings }: PubSubConfig) => settings.subscribers + (scenario === "add" ? 1 : 0);

function status(config: PubSubConfig, index: number, step: number, topic: boolean): SubscriberStatus {
  const { scenario, settings } = config;
  if (scenario === "add" && index === settings.subscribers) {
    if (step < joinStep) return "absent";
    if (!topic && step < joinStep + redeploySteps) return "pending";
  }
  if (scenario === "slow" && index === 0 && step >= downFrom && step <= downTo) return "down";
  return "up";
}

const emptyLane = (config: PubSubConfig): PubSubLane => ({
  subscribers: Array.from({ length: subscriberCount(config) }, () => (
    { status: "up", delivered: 0, lost: 0, backlog: 0, deliveredNow: 0, lostNow: 0 }
  )),
  published: 0, calls: 0, callsNow: 0, changes: 0,
});

function stepLane(previous: PubSubLane, config: PubSubConfig, step: number, published: number, topic: boolean): PubSubLane {
  const subscribers = previous.subscribers.map((subscriber, index): Subscriber => {
    const state = status(config, index, step, topic);
    const base = { ...subscriber, status: state, deliveredNow: 0, lostNow: 0 };
    if (state === "absent") return base;
    if (topic) {
      const backlog = subscriber.backlog + published;
      const taken = state === "down" ? 0 : Math.min(backlog, consumeRate);
      return { ...base, backlog: backlog - taken, delivered: subscriber.delivered + taken, deliveredNow: taken };
    }
    if (state === "up") return { ...base, delivered: subscriber.delivered + published, deliveredNow: published };
    return { ...base, lost: subscriber.lost + published, lostNow: published };
  });
  const callsNow = topic ? published : published * subscribers.filter(({ status: state }) => state === "up" || state === "down").length;
  return {
    subscribers,
    published: previous.published + published,
    calls: previous.calls + callsNow,
    callsNow,
    changes: !topic && config.scenario === "add" && step >= joinStep ? 1 : 0,
  };
}

export const pubSubModel: StepModel<PubSubConfig, PubSubState> = {
  initial: config => ({ step: 0, published: 0, direct: emptyLane(config), topic: emptyLane(config) }),
  isComplete: ({ step, topic }) => step >= publishWindow && topic.subscribers.every(({ backlog }) => backlog === 0),
  advance(previous, config) {
    const step = previous.step + 1;
    const published = step <= publishWindow ? config.settings.events : 0;
    return {
      step,
      published,
      direct: stepLane(previous.direct, config, step, published, false),
      topic: stepLane(previous.topic, config, step, published, true),
    };
  },
};
