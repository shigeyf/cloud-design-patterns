import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { priorityCopy } from "./copy";
import { defaultPrioritySettings, priorityModel } from "./model";
import type { PriorityConfig, PriorityState } from "./model";
import { PriorityDiagram } from "./PriorityDiagram";

function run(config: PriorityConfig, steps: number) {
  let state = priorityModel.initial(config);
  for (let i = 0; i < steps; i++) state = priorityModel.advance(state, config);
  return state;
}

function render(state: PriorityState, prioritized: boolean, language: "ja" | "en" = "en") {
  return renderToStaticMarkup(<PriorityDiagram lane={prioritized ? state.prioritized : state.fifo}
    prioritized={prioritized} arrived={state.arrived} step={state.step} text={priorityCopy[language]} />);
}

function packets(markup: string, tone: "good" | "wait") {
  return [...markup.matchAll(new RegExp(`class="particle ${tone} pq-packet" data-priority="([^"]+)" data-message="([^"]+)"`, "g"))]
    .map(([, priority, id]) => ({ priority, id: Number(id) }));
}

const backlog: PriorityConfig = { scenario: "backlog", settings: defaultPrioritySettings };

describe("priority queue isometric scene", () => {
  it("routes actual selected urgent work to the worker while FIFO serves the older backlog", () => {
    const state = run(backlog, 2);
    const priority = render(state, true);
    const fifo = render(state, false);
    expect(packets(priority, "good").map(packet => packet.id)).toEqual(state.prioritized.served.map(message => message.id));
    expect(packets(priority, "good").every(packet => packet.priority === "high")).toBe(true);
    expect(packets(fifo, "good").map(packet => packet.id)).toEqual(state.fifo.served.map(message => message.id));
    expect(packets(fifo, "good").some(packet => packet.priority === "high")).toBe(false);
    expect(priority).toContain('data-rail="dispatch-high" d="M325,66 L350,66 L350,116 L400,116"');
    expect(priority).toContain('data-route="M325,66 L350,66 L350,116 L400,116"');
    expect(priority).toContain('data-rail="intake-high" d="M120,116 L140,116 L140,66 L165,66"');
    expect(priority).toContain('data-selected="3"');
  });

  it("shows aging selections from their original queue and the waiting starvation state", () => {
    const aging: PriorityConfig = { scenario: "aging", settings: { ...defaultPrioritySettings, aging: 2 } };
    const state = run(aging, 3);
    expect(state.prioritized.served.some(message => message.priority === "low")).toBe(true);
    expect(packets(render(state, true), "good").map(packet => packet.id).sort()).toEqual(state.prioritized.served.map(message => message.id).sort());
    const starved = render(run({ ...aging, scenario: "surge" }, 5), true, "ja");
    expect(starved).toContain("pq-rack pq-starved");
    expect(starved).toContain("ワーカー");
  });

  it("keeps empty and reset frames static with localized state", () => {
    const initial = priorityModel.initial(backlog);
    const markup = render(initial, true, "en");
    expect(markup).toContain("Workers");
    expect(markup).toContain("0 waiting");
    expect(markup).not.toContain('class="particle');
    expect(markup).not.toContain('data-selected="3"');
  });
});
