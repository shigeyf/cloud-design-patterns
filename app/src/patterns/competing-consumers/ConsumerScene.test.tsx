import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ConsumerScene } from "./ConsumerScene";
import { consumerCopy } from "./copy";
import { consumerModel, defaultConsumerSettings } from "./model";
import type { ConsumerConfig, ConsumerState } from "./model";

function render(state: ConsumerState, previous: ConsumerState | null) {
  return renderToStaticMarkup(<ConsumerScene lane={state.group} previous={previous?.group ?? null}
    step={state.step} group text={consumerCopy.en} />);
}

describe("competing consumers scene", () => {
  it("shows actual queued messages and routes each claim and completion to its worker", () => {
    const config: ConsumerConfig = { scenario: "scale", settings: { consumers: 2, arrivals: 4, work: 1 } };
    const initial = consumerModel.initial(config);
    const state = consumerModel.advance(initial, config);
    const markup = render(state, initial);
    expect(markup).toContain('data-message-id="3"');
    expect(markup).toContain('data-message-id="4"');
    expect(markup).not.toContain('data-message-id="1"');
    expect(markup).toContain('data-flow="claim" data-worker="1"');
    expect(markup).toContain('data-flow="claim" data-worker="2"');
    expect(markup).toContain('data-flow="finished" data-worker="1"');
    expect(markup).toContain('data-flow="finished" data-worker="2"');
    expect(markup).toContain('data-consumer="1" data-status="idle"');
  });

  it("keeps a failed worker's locked message visible and returns it from that worker", () => {
    const config: ConsumerConfig = { scenario: "crash", settings: defaultConsumerSettings };
    let previous = consumerModel.initial(config);
    let current = previous;
    for (let i = 0; i < 20; i++) {
      current = consumerModel.advance(previous, config);
      if (current.group.crashedNow) {
        expect(render(current, previous)).toContain(`down #${current.group.consumers[0].message!.id}`);
      }
      if (current.group.returned) break;
      previous = current;
    }
    expect(current.group.returned).toBe(1);
    const markup = render(current, previous);
    expect(markup).toContain('data-flow="return" data-worker="1"');
    expect(markup).toContain('data-flow="claim"');
  });

  it("renders a meaningful initial state without fabricated traffic", () => {
    const config: ConsumerConfig = { scenario: "scale", settings: defaultConsumerSettings };
    const markup = render(consumerModel.initial(config), null);
    expect(markup.match(/data-consumer=/g)).toHaveLength(4);
    expect(markup).toContain("Queue · 0");
    expect(markup).not.toContain('data-flow="claim"');
    expect(markup).not.toContain('data-message-id=');
  });

  it("distinguishes the comparison lanes even when the group has one consumer", () => {
    const config: ConsumerConfig = { scenario: "scale", settings: { ...defaultConsumerSettings, consumers: 1 } };
    const state = consumerModel.initial(config);
    const baseline = renderToStaticMarkup(<ConsumerScene lane={state.single} previous={null}
      step={0} group={false} text={consumerCopy.en} />);
    expect(baseline).toContain('data-request-flow="baseline"');
    expect(render(state, null)).toContain('data-request-flow="primary"');
  });
});
