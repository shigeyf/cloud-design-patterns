import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { OutboxScene } from "./OutboxScene";
import { defaultOutboxConfig, outboxModel } from "./model";
import type { OutboxConfig } from "./model";

function frame(config: OutboxConfig, steps: number, outbox: boolean) {
  let state = outboxModel.initial(config);
  for (let i = 0; i < steps; i++) state = outboxModel.advance(state, config);
  return renderToStaticMarkup(<OutboxScene state={state} outbox={outbox} />);
}

describe("transactional outbox traffic", () => {
  it("shows a committed response but no dual-write publication after an app crash", () => {
    const dual = frame(defaultOutboxConfig, 2, false);
    const safe = frame(defaultOutboxConfig, 2, true);
    expect(dual).toContain('data-route="committed"');
    expect(dual).not.toContain('data-route="dualPublish"');
    expect(dual).not.toContain('data-route="deliver"');
    expect(safe).toContain('data-route="publish" data-order="2"');
    expect(safe).toContain('data-route="deliver" data-order="2"');
    expect(frame(defaultOutboxConfig, 0, true)).not.toContain("ot-packet ot-packet-");
  });

  it("shows a failed publish and retained orders, then sends them on broker recovery", () => {
    const config: OutboxConfig = { scenario: "broker", consumer: "plain" };
    const blocked = frame(config, 3, true);
    expect(blocked).toContain('data-route="publish" data-order="2"');
    expect(blocked).toContain('data-route="publish" data-order="3"');
    expect(blocked).toContain('data-route="failure"');
    expect(blocked).not.toContain('data-route="deliver"');
    const recovered = frame(config, 4, true);
    expect(recovered).not.toContain('data-route="commit"');
    expect(recovered).toContain('data-route="deliver" data-order="2"');
    expect(recovered).toContain('data-route="deliver" data-order="3"');
  });

  it("marks redelivery even when an idempotent consumer ignores the duplicate", () => {
    const config: OutboxConfig = { scenario: "duplicate", consumer: "idempotent" };
    const markup = frame(config, 3, true);
    expect(markup).toContain('ot-packet-repeat" data-route="deliver" data-order="2"');
    expect(markup).toContain('ot-packet-request" data-route="deliver" data-order="3"');
  });
});
