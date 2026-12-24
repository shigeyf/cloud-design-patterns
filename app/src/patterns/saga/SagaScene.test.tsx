import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { defaultSagaConfig, sagaModel } from "./model";
import { SagaScene } from "./SagaScene";

const config = defaultSagaConfig;
const next = (state: ReturnType<typeof sagaModel.initial>) => sagaModel.advance(state, config);
const scene = (state: ReturnType<typeof sagaModel.initial>, lane: "plain" | "saga", reducedMotion = false) =>
  renderToStaticMarkup(<SagaScene lane={lane} mode={config.mode} data={state[lane]} step={state.step} reducedMotion={reducedMotion} />);

describe("saga scene traffic", () => {
  it("only sends traffic to the service for the current model step", () => {
    const initial = sagaModel.initial(config);
    expect(scene(initial, "saga")).not.toContain("sg-packet");
    const stock = next(initial);
    const markup = scene(stock, "saga");
    expect(markup).toContain('data-service="stock" data-active="true"');
    expect(markup).toContain('data-service="payment" data-active="false"');
    expect(markup.match(/class="sg-packet/g)).toHaveLength(2);
    expect(markup).toContain("sg-success");
  });

  it("shows failed responses and saga compensation, but no baseline traffic during compensation", () => {
    const stock = next(sagaModel.initial(config));
    const payment = next(stock);
    const failed = next(payment);
    expect(scene(failed, "saga")).toContain("sg-error");
    expect(scene(failed, "saga")).toContain('data-service="shipment" data-active="true"');
    const undo = next(failed);
    expect(scene(undo, "saga")).toContain('data-service="payment" data-active="true"');
    expect(scene(undo, "saga")).toContain('data-phase="compensate"');
    expect(scene(undo, "plain")).not.toContain("sg-packet");
  });

  it("keeps state visible without packets when motion is reduced and changes the choreography driver", () => {
    const state = next(sagaModel.initial(config));
    const reduced = scene(state, "saga", true);
    expect(reduced).not.toContain("sg-packet");
    expect(reduced).toContain('data-service="stock" data-active="true"');
    expect(reduced).toContain('data-state="good"');
    const choreography = renderToStaticMarkup(<SagaScene lane="saga" mode="choreography" data={state.saga}
      step={state.step} reducedMotion />);
    expect(choreography).toContain('data-kind="queue"');
  });
});
