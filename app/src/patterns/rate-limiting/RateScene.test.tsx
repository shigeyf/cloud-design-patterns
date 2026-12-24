import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RateScene } from "./RateScene";

const noop = () => {};
const scene = (overrides: Partial<Parameters<typeof RateScene>[0]> = {}) => renderToStaticMarkup(
  <RateScene paced texts={{ caller: "Caller", gate: "Sender gate", queue: "Send queue", backend: "Backend API" }}
    queue={6} waiting={false} incoming={10} sent={4} accepted={4} rejected={0} arrived={false} reducedMotion={false}
    onReceive={noop} onStore={noop} onSend={noop} onReturn={noop} {...overrides} />,
);

describe("Rate Limiting traffic art", () => {
  it("branches the burst into queued and dispatched requests without returning accepted requests", () => {
    const markup = scene();
    expect(markup.match(/--rate-stage:0/g)).toHaveLength(10);
    expect(markup.match(/--rate-stage:1/g)).toHaveLength(10);
    expect(markup.match(/rate-packet-spur/g)).toHaveLength(6);
    expect(markup).not.toContain("rate-packet-429");
  });

  it("picks up only the requests being sent from the queue before dispatch on later seconds", () => {
    const markup = scene({ incoming: 0 });
    expect(markup.match(/rate-packet-spur/g)).toHaveLength(4);
    expect(markup.match(/--rate-stage:0/g)).toHaveLength(4);
    expect(markup.match(/--rate-stage:1/g)).toHaveLength(4);
  });

  it("animates only the rejected count back after dispatch", () => {
    const markup = scene({ accepted: 1, rejected: 3 });
    expect(markup.match(/rate-packet-429/g)).toHaveLength(3);
    expect(markup.match(/--rate-stage:2/g)).toHaveLength(3);
  });

  it("keeps the queue count visible without animating in reduced motion or while paused", () => {
    expect(scene({ reducedMotion: true })).not.toContain("rate-packet");
    const paused = scene({ waiting: true, incoming: 0, sent: 0, accepted: 0 });
    expect(paused).toContain("Send queue: 6");
    expect(paused).not.toContain("rate-packet");
  });
});
