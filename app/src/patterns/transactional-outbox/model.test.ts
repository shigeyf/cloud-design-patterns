import { describe, expect, it } from "vitest";
import { defaultOutboxConfig, downstreamOrders, duplicateEffects, lostEvents, outboxModel, scripts } from "./model";
import type { OutboxConfig, OutboxState } from "./model";

function run(overrides: Partial<OutboxConfig> = {}) {
  const config = { ...defaultOutboxConfig, ...overrides };
  const states: OutboxState[] = [];
  let state = outboxModel.initial(config);
  while (!outboxModel.isComplete?.(state)) {
    state = outboxModel.advance(state, config);
    states.push(state);
  }
  return states;
}

describe("transactional outbox", () => {
  it("delivers every order from both lanes when nothing fails", () => {
    const first = run().at(0);
    expect(first?.dual).toMatchObject({ committed: [1], broker: [1], processed: [1] });
    expect(first?.outbox).toMatchObject({ committed: [1], pending: [], broker: [1], processed: [1] });
  });

  it("loses the message of a dual write when the app crashes between the commit and the publish", () => {
    const states = run();
    expect(states[1].last?.dual).toBe("crashed");
    expect(states[1].dual).toMatchObject({ committed: [1, 2], broker: [1] });
    const last = states.at(-1);
    expect(last?.dual).toMatchObject({ committed: [1, 2, 3], broker: [1, 3] });
    expect(lostEvents(last!.dual)).toBe(1);
  });

  it("still publishes the outbox record after the app crash because it was committed with the state", () => {
    const states = run();
    expect(states[1].last?.outbox).toMatchObject({ appCrashed: true, relay: "published", sent: [2] });
    expect(states.at(-1)?.outbox).toMatchObject({ committed: [1, 2, 3], pending: [], broker: [1, 2, 3] });
    expect(states.every(state => lostEvents(state.outbox) === 0)).toBe(true);
  });

  it("keeps outbox records pending while the broker is down and publishes them in order after recovery", () => {
    const states = run({ scenario: "broker" });
    expect(states[1].outbox).toMatchObject({ pending: [2], broker: [1] });
    expect(states[2].outbox).toMatchObject({ pending: [2, 3], broker: [1] });
    expect(states[2].last?.outbox.relay).toBe("blocked");
    expect(states[3].last?.step.order).toBeNull();
    expect(states[3].outbox).toMatchObject({ pending: [], broker: [1, 2, 3], processed: [1, 2, 3] });
    expect(lostEvents(states[3].dual)).toBe(2);
    expect(states[3].dual.broker).toEqual([1]);
  });

  it("redelivers when the relay crashes before recording the send, and the consumer decides the effect", () => {
    const plain = run({ scenario: "duplicate", consumer: "plain" });
    expect(plain[1].last?.outbox).toMatchObject({ relay: "unmarked", sent: [2], redelivered: [] });
    expect(plain[1].outbox.pending).toEqual([2]);
    expect(plain[2].last?.outbox).toMatchObject({ relay: "published", sent: [2, 3], redelivered: [2] });
    const finalPlain = plain.at(-1)!;
    expect(finalPlain.outbox).toMatchObject({ pending: [], broker: [1, 2, 2, 3], processed: [1, 2, 2, 3] });
    expect(duplicateEffects(finalPlain.outbox)).toBe(1);
    expect(duplicateEffects(finalPlain.dual)).toBe(0);

    const finalIdempotent = run({ scenario: "duplicate", consumer: "idempotent" }).at(-1)!;
    expect(finalIdempotent.outbox.broker).toEqual([1, 2, 2, 3]);
    expect(finalIdempotent.outbox.processed).toEqual([1, 2, 3]);
    expect(duplicateEffects(finalIdempotent.outbox)).toBe(0);
    expect(downstreamOrders(finalIdempotent.outbox)).toBe(3);
  });

  it("runs each script to its end, carries the total, and stops there", () => {
    for (const scenario of Object.keys(scripts) as (keyof typeof scripts)[]) {
      const states = run({ scenario });
      expect(states).toHaveLength(scripts[scenario].length);
      expect(states.every(state => state.total === scripts[scenario].length)).toBe(true);
    }
    const done = run().at(-1)!;
    expect(outboxModel.advance(done, defaultOutboxConfig)).toBe(done);
  });

  it("is deterministic after reset", () => {
    for (const scenario of Object.keys(scripts) as (keyof typeof scripts)[]) {
      expect(run({ scenario })).toEqual(run({ scenario }));
    }
    expect(outboxModel.initial(defaultOutboxConfig)).toEqual(outboxModel.initial(defaultOutboxConfig));
  });
});
