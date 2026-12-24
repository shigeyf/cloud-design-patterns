import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { queueCopy } from "./copy";
import { defaultQueueSettings, queueModel } from "./model";
import { QueueDiagram } from "./QueueDemo";
import type { QueueConfig, QueueState } from "./model";

function frame(settings = defaultQueueSettings) {
  const config: QueueConfig = { scenario: "burst", settings };
  let state = queueModel.initial(config);
  for (let i = 0; i < 3; i++) state = queueModel.advance(state, config);
  const burst = queueModel.advance(state, config);
  const drain = queueModel.advance(burst, config);
  return { before: state, burst, drain, capacity: settings.capacity };
}

function render(current: QueueState, previous: QueueState | null, capacity?: number, language: keyof typeof queueCopy = "en") {
  return renderToStaticMarkup(<QueueDiagram lane={capacity === undefined ? current.direct : current.buffered}
    previous={previous && (capacity === undefined ? previous.direct : previous.buffered)}
    step={current.step} arrivals={current.arrivals} totalArrivals={current.totalArrivals}
    processing={defaultQueueSettings.processing} capacity={capacity} text={queueCopy[language]} />);
}

function rail(markup: string, name: string) {
  const [, route] = markup.match(new RegExp(`data-rail="${name}" d="([^"]+)"`)) ?? [];
  expect(route).toBeDefined();
  return route;
}

function packetRoutes(markup: string, tone: "good" | "wait" | "bad") {
  const attr = new RegExp(`class="particle ${tone} queue-packet" style="offset-path:path\\(&#x27;([^&]+)`, "g");
  return [...markup.matchAll(attr)].map(([, route]) => route);
}

describe("queue comparison scene", () => {
  it("shows a timed-out worker only in the direct lane and waiting motion only in the buffered lane", () => {
    const { before, burst, capacity } = frame();
    const direct = render(burst, before);
    const buffered = render(burst, before, capacity);

    expect(direct).toContain('data-kind="server" data-state="bad"');
    expect(direct).toContain("Timed out");
    expect(direct).toContain('class="particle bad queue-packet"');
    expect(direct).not.toContain('data-kind="queue"');
    expect(buffered).toContain('data-kind="queue" data-state="wait"');
    expect(buffered).toContain('data-kind="server" data-state="good"');
    expect(buffered).toContain("6 / 8");
    expect(buffered).toContain('class="particle wait queue-packet"');
    expect(buffered).not.toContain('class="particle bad queue-packet"');
  });

  it("uses the intake and dispatch rails for new buffered completions and the worker before a timeout", () => {
    const { before, burst, drain, capacity } = frame();
    const buffered = render(burst, before, capacity);
    const intake = rail(buffered, "intake");
    const dispatch = rail(buffered, "dispatch");
    expect(new Set(packetRoutes(buffered, "good"))).toEqual(new Set([`${intake} L${dispatch.slice(1)}`]));
    expect(new Set(packetRoutes(buffered, "wait"))).toEqual(new Set([intake]));
    expect(new Set(packetRoutes(render(drain, burst, capacity), "good"))).toEqual(new Set([dispatch]));

    const direct = render(burst, before);
    const main = rail(direct, "direct");
    const timeout = rail(direct, "timeout");
    expect(timeout.split(" ")[0]).toBe(main.split(" ").at(-1)?.replace("L", "M"));
    expect(new Set(packetRoutes(direct, "bad"))).toEqual(new Set([`${main} ${timeout.split(" ").slice(1).join(" ")}`]));
  });

  it("updates the fill as the burst drains and resets without stale particles", () => {
    const { burst, drain, capacity } = frame();
    const draining = render(drain, burst, capacity);
    const reset = render(queueModel.initial({ scenario: "burst", settings: defaultQueueSettings }), null, capacity);
    expect(draining).toContain("5 / 8");
    expect(packetRoutes(draining, "good")).toHaveLength(3);
    expect(packetRoutes(draining, "wait")).toHaveLength(2);
    expect(reset).toContain("0 / 8");
    expect(reset).not.toContain('class="particle');
  });

  it("distinguishes a full buffer from zero capacity and keeps diagram labels localized", () => {
    for (const capacity of [2, 0]) {
      const { before, burst } = frame({ ...defaultQueueSettings, capacity });
      const buffered = render(burst, before, capacity, "ja");
      expect(buffered).toContain("待ち行列");
      expect(packetRoutes(buffered, "bad").length).toBeGreaterThan(0);
      expect(buffered.includes("満杯")).toBe(capacity > 0);
    }
  });
});
