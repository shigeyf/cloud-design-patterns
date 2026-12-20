import { describe, expect, it } from "vitest";
import { consumeRate, defaultPubSubSettings, downFrom, downTo, joinStep, publishWindow, pubSubModel, redeploySteps, subscriberCount } from "./model";
import type { PubSubConfig, PubSubScenario, PubSubSettings } from "./model";

function run(count: number, scenario: PubSubScenario, settings: Partial<PubSubSettings> = {}) {
  const config: PubSubConfig = { scenario, settings: { ...defaultPubSubSettings, ...settings } };
  let state = pubSubModel.initial(config);
  return Array.from({ length: count }, () => {
    state = pubSubModel.advance(state, config);
    return state;
  });
}

const total = publishWindow * defaultPubSubSettings.events;

describe("publisher-subscriber", () => {
  it("makes the publisher call every subscriber directly but only the topic once per event", () => {
    const [first] = run(1, "steady");
    expect(first.direct.callsNow).toBe(2 * 3);
    expect(first.topic.callsNow).toBe(2);
    const last = run(12, "steady")[11];
    expect(last.direct.calls).toBe(total * 3);
    expect(last.topic.calls).toBe(total);
    for (const lane of [last.direct, last.topic]) {
      expect(lane.subscribers.map(({ delivered }) => delivered)).toEqual([total, total, total]);
      expect(lane.subscribers.every(({ lost }) => lost === 0)).toBe(true);
    }
  });

  it("loses events for a down subscriber on the direct path but keeps them in the subscription", () => {
    const states = run(14, "slow");
    const downSteps = downTo - downFrom + 1;
    const at = (step: number) => states[step - 1];
    expect(at(downFrom).direct.subscribers[0].status).toBe("down");
    expect(at(downTo).direct.subscribers[0].lost).toBe(downSteps * 2);
    expect(at(downTo).topic.subscribers[0].backlog).toBe(downSteps * 2);
    expect(at(downTo).topic.subscribers[0].lost).toBe(0);
    const last = states[13];
    expect(last.direct.subscribers[0].delivered).toBe(total - downSteps * 2);
    expect(last.topic.subscribers[0].delivered).toBe(total);
    expect(last.direct.subscribers.slice(1).map(({ delivered }) => delivered)).toEqual([total, total]);
  });

  it("drains a recovered subscription at the consumer's rate and then completes", () => {
    const states = run(14, "slow");
    const recovery = states[downTo];
    expect(recovery.topic.subscribers[0].deliveredNow).toBe(consumeRate);
    const done = states.find(state => pubSubModel.isComplete?.(state))!;
    expect(done.topic.subscribers.every(({ backlog }) => backlog === 0)).toBe(true);
    expect(done.step).toBeGreaterThan(publishWindow);
  });

  it("needs a publisher change and a redeploy for a new subscriber, but only a subscription for a topic", () => {
    const states = run(12, "add");
    const extra = defaultPubSubSettings.subscribers;
    expect(subscriberCount({ scenario: "add", settings: defaultPubSubSettings })).toBe(4);
    expect(states[joinStep - 2].direct.subscribers[extra].status).toBe("absent");
    expect(states[joinStep - 2].direct.changes).toBe(0);
    expect(states[joinStep - 1].direct.subscribers[extra].status).toBe("pending");
    expect(states[joinStep - 1].direct.changes).toBe(1);
    expect(states[joinStep - 1].topic.changes).toBe(0);
    const last = states[11];
    const joined = (publishWindow - joinStep + 1) * 2;
    expect(last.topic.subscribers[extra].delivered).toBe(joined);
    expect(last.direct.subscribers[extra].delivered).toBe(joined - redeploySteps * 2);
    expect(last.direct.subscribers[extra].lost).toBe(redeploySteps * 2);
    expect(last.topic.subscribers[extra].lost).toBe(0);
  });

  it("calls the new subscriber directly only after the redeploy", () => {
    const states = run(joinStep + redeploySteps, "add");
    expect(states[joinStep - 1].direct.callsNow).toBe(2 * 3);
    expect(states[joinStep + redeploySteps - 1].direct.callsNow).toBe(2 * 4);
  });

  it.each([2, 5])("never loses events on the topic with %i subscribers, and replays deterministically", subscribers => {
    for (const scenario of ["steady", "slow", "add"] as const) {
      const states = run(20, scenario, { subscribers, events: 3 });
      const last = states[19];
      expect(last.topic.subscribers.every(({ lost, backlog }) => lost === 0 && backlog === 0)).toBe(true);
      expect(states).toEqual(run(20, scenario, { subscribers, events: 3 }));
    }
  });
});
