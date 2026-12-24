import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { choreographyCopy } from "./copy";
import { BusDiagram, ControllerDiagram } from "./diagrams";
import { choreographyModel, defaultChoreographySettings } from "./model";
import type { ChoreographyScenario } from "./model";

function scene(scenario: ChoreographyScenario, steps: number, animate = true) {
  const config = { scenario, settings: defaultChoreographySettings };
  let state = choreographyModel.initial(config);
  for (let i = 0; i < steps; i++) state = choreographyModel.advance(state, config);
  const props = { step: state.step, animate, config, text: choreographyCopy.en };
  return {
    controller: renderToStaticMarkup(<ControllerDiagram {...props} lane={state.orchestrated} />),
    bus: renderToStaticMarkup(<BusDiagram {...props} lane={state.choreographed} />),
  };
}

function flow(markup: string, name: string) {
  return markup.match(new RegExp(`<g data-flow="${name}">(.*?)</g>`))?.[1] ?? "";
}

describe("choreography scenes", () => {
  it("routes real events via the bus, without inventing a notification subscriber", () => {
    const { bus } = scene("normal", 4);
    expect(bus).toContain('data-bus="topic"');
    expect(bus).toContain('data-service="notification" data-available="false"');
    expect(flow(bus, "unsubscribed")).toContain("particle good");
    expect(flow(bus, "shipping-to-notification")).not.toContain("particle");
    expect(flow(bus, "inventory-to-shipping")).toContain("particle good");
  });

  it("shows outage failures returning to the controller and held subscription events", () => {
    const { controller, bus } = scene("outage", 3);
    expect(flow(controller, "failure")).toContain("particle bad");
    expect(flow(controller, "failure")).toContain("--x0:190px;--y0:272px");
    expect(bus).toContain('data-waiting="1"');
    expect(bus).toContain("Waiting 1");
    expect(bus).toContain("Down");
    expect(flow(bus, "payment-to-inventory")).toContain("particle wait");
    expect(flow(bus, "payment-to-inventory")).toContain("--x3:410px;--y3:207px");
  });

  it("adds the subscriber and keeps state visible without animation", () => {
    const animated = scene("newParticipant", 4);
    expect(animated.bus).toContain('data-service="notification" data-available="true"');
    expect(flow(animated.bus, "shipping-to-notification")).toContain("particle good");
    expect(animated.controller).toContain("Redeploy ×1");
    expect(flow(animated.controller, "notification-reply")).toContain("particle good");
    expect(animated.bus).toContain("Subscribed");
    expect(animated.controller).not.toContain("Subscribed");
    const still = scene("outage", 3, false);
    expect(still.bus).toContain("Waiting 1");
    expect(still.bus).not.toContain('data-flow="');
    expect(still.controller).toContain("Stopped 1");
  });

  it("keeps every released particle within the existing playback interval", () => {
    const config = { scenario: "outage", settings: { orders: 8, duration: 1, outage: 6 } } as const;
    let state = choreographyModel.initial(config);
    for (let i = 0; i < 9; i++) state = choreographyModel.advance(state, config);
    const markup = renderToStaticMarkup(<BusDiagram lane={state.choreographed} step={state.step} animate config={config} text={choreographyCopy.en} />);
    const particles = flow(markup, "inventory-to-shipping");
    expect(particles.match(/<circle/g)?.length).toBeGreaterThan(4);
    expect(particles).toContain("animation-delay:900ms");
  });
});
