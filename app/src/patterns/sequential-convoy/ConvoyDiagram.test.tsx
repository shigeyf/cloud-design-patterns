import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ConvoyDiagram } from "./ConvoyDiagram";
import { convoyCopy } from "./copy";
import { convoyModel, defaultConvoySettings } from "./model";
import type { ConvoyConfig } from "./model";

const config: ConvoyConfig = { scenario: "consumerFailure", baseline: "competing", settings: defaultConvoySettings };
const states = [convoyModel.initial(config)];
for (let i = 0; i < 12; i += 1) states.push(convoyModel.advance(states[i], config));
const scene = (step: number, kind: "baseline" | "sessions" = "sessions") => renderToStaticMarkup(
  <ConvoyDiagram kind={kind} step={step} lane={states[step][kind]} config={config} text={convoyCopy.en} />,
);

describe("convoy scene", () => {
  it("shows each pending message in its session row and dispatches actual messages", () => {
    const initial = scene(0);
    expect(initial.match(/data-session=/g)).toHaveLength(3);
    expect(initial.match(/data-message=/g)).toHaveLength(9);
    expect(initial).not.toContain("data-moving-message");
    const first = scene(1);
    expect(first).toContain('data-moving-message="A1"');
    expect(first).toContain('data-moving-message="B1"');
    expect(first).toContain('data-moving-message="C1"');
    expect(first).toContain('data-result="A1" data-state="running"');
    expect(first).toContain("Lock A");
  });

  it("shows settled messages, an unsettled lock, and the redelivery on the correct steps", () => {
    expect(scene(2)).toContain('data-result="A1" data-state="done"');
    expect(scene(2)).toContain('data-phase="settle" data-moving-message="A1"');
    const failed = scene(4);
    expect(failed).toContain('data-state="down"');
    expect(failed).toContain('chip g0 held" data-message="A2"');
    expect(failed).toContain('data-result="A2" data-state="waiting"');
    expect(failed).not.toContain('data-phase="settle" data-moving-message="A2"');
    expect(scene(8)).toContain('data-phase="dispatch" data-moving-message="A2"');
    expect(scene(12)).toContain('data-result="A3" data-state="done"');
  });

  it("uses the actual single consumer count in the comparison lane", () => {
    const single: ConvoyConfig = { ...config, baseline: "single" };
    const state = convoyModel.initial(single);
    const markup = renderToStaticMarkup(<ConvoyDiagram kind="baseline" step={0} lane={state.baseline} config={single} text={convoyCopy.ja} />);
    expect(markup.match(/data-consumer=/g)).toHaveLength(1);
    expect(markup).toContain("キュー");
    expect(markup).not.toContain("data-session=");
  });
});
