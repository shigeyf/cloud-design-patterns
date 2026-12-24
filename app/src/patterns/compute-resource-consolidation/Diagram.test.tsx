import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Diagram } from "./Diagram";
import { consolidationCopy } from "./copy";
import { consolidationModel, defaultConsolidationConfig } from "./model";

const config = { ...defaultConsolidationConfig, scenario: "simultaneous" as const };
const initial = consolidationModel.initial(config);
const first = consolidationModel.advance(initial, config);
const spike = consolidationModel.advance(first, config);
const render = (lane: typeof initial.shared, placement: "shared" | "separate", step: number) =>
  renderToStaticMarkup(<Diagram lane={lane} placement={placement} step={step} config={config} text={consolidationCopy.en} />);

describe("consolidation diagram", () => {
  it("shows one shared host versus one per task and does not animate before a step", () => {
    const shared = render(initial.shared, "shared", 0);
    const separate = render(initial.separate, "separate", 0);
    expect(shared.match(/data-kind="server"/g)).toHaveLength(1);
    expect(separate.match(/data-kind="server"/g)).toHaveLength(config.tasks);
    expect(shared).not.toContain('data-packet=');
  });

  it("shows routes and responses for served work and marks overloaded tasks", () => {
    const shared = render(spike.shared, "shared", spike.step);
    const separate = render(spike.separate, "separate", spike.step);
    expect(shared.match(/data-packet="request"/g)).toHaveLength(config.tasks);
    expect(shared.match(/data-packet="response"/g)).toHaveLength(config.tasks);
    expect(shared).toContain('data-demand="60" data-served="25"');
    expect(shared).toContain("Unserved 140");
    expect(separate).toContain('data-demand="60" data-served="60"');
    expect(separate).not.toContain('data-state="bad"');
    expect(shared).toContain('data-state="bad"');
  });

  it("does not show a successful response for a task receiving no capacity", () => {
    const lane = { ...spike.shared, tasks: spike.shared.tasks.map((task, index) => index ? task : { ...task, served: 0 }) };
    const markup = render(lane, "shared", spike.step);
    expect(markup.match(/data-packet="request"/g)).toHaveLength(config.tasks);
    expect(markup.match(/data-packet="response"/g)).toHaveLength(config.tasks - 1);
  });
});
