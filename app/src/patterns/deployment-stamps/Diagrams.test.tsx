import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { stampsCopy } from "./copy";
import { SingleDiagram, StampsDiagram } from "./Diagrams";
import { defaultStampsConfig, stampsModel } from "./model";

const config = defaultStampsConfig;

function stateAt(step: number) {
  let state = stampsModel.initial(config);
  for (let i = 0; i < step; i++) state = stampsModel.advance(state, config);
  return state;
}

describe("deployment stamps diagrams", () => {
  it("routes traffic only to deployed stamps along the drawn request and return rails", () => {
    const state = stateAt(0);
    const markup = renderToStaticMarkup(<StampsDiagram lane={state.stamps} step={0} config={config} text={stampsCopy.en} />);
    expect(markup.match(/data-active="true"/g)).toHaveLength(2);
    expect(markup.match(/data-active="false"/g)).toHaveLength(3);
    expect(markup).toContain('d="M219 262 H280 V81 H344"');
    expect(markup).toContain("offset-path:path(&#x27;M219 262 H280 V81 H344&#x27;)");
    expect(markup).toContain('d="M344 95 H292 V278 H219"');
    expect(markup).toContain("offset-path:path(&#x27;M344 95 H292 V278 H219&#x27;)");
    expect(markup).toContain("Not deployed");
  });

  it("shows failed responses only from the affected deployment and preserves healthy held stamps", () => {
    const rollout = { ...config, scenario: "rollout" as const };
    let state = stampsModel.initial(rollout);
    for (let i = 0; i < 3; i++) state = stampsModel.advance(state, rollout);
    const stamps = renderToStaticMarkup(<StampsDiagram lane={state.stamps} step={3} config={rollout} text={stampsCopy.ja} />);
    const single = renderToStaticMarkup(<SingleDiagram lane={state.single} step={3} config={rollout} text={stampsCopy.en} />);
    expect(stamps).toContain('data-stamp="1" data-status="failing"');
    expect(stamps).toContain('data-stamp="2" data-status="held"');
    expect(stamps).toContain('data-packet="response" data-outcome="bad"');
    expect(stamps).toContain('data-packet="response" data-outcome="good"');
    expect(stamps).toContain("展開を保留");
    expect(single).toContain('data-packet="response" data-outcome="bad"');
  });

  it("shows slow rather than failed traffic when the single deployment exceeds capacity", () => {
    const state = stateAt(2);
    const markup = renderToStaticMarkup(<SingleDiagram lane={state.single} step={2} config={config} text={stampsCopy.en} />);
    expect(markup).toContain('data-packet="response" data-outcome="wait"');
    expect(markup).not.toContain('data-packet="response" data-outcome="bad"');
  });
});
