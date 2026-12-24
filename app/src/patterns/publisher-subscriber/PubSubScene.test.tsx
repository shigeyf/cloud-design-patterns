import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PubSubScene } from "./PubSubScene";
import { pubSubCopy } from "./copy";
import { defaultPubSubSettings, downFrom, downTo, joinStep, pubSubModel, publishWindow, redeploySteps } from "./model";
import type { PubSubConfig, PubSubScenario, PubSubState } from "./model";

function states(scenario: PubSubScenario, steps: number) {
  const config: PubSubConfig = { scenario, settings: defaultPubSubSettings };
  const result = [pubSubModel.initial(config)];
  while (result.length <= steps) result.push(pubSubModel.advance(result[result.length - 1], config));
  return result;
}

function render(current: PubSubState, previous: PubSubState | null, topic: boolean) {
  return renderToStaticMarkup(<PubSubScene lane={topic ? current.topic : current.direct}
    previous={previous && (topic ? previous.topic : previous.direct)} step={current.step}
    published={current.published} text={pubSubCopy.en} topic={topic} />);
}

describe("publisher subscriber scene", () => {
  it("shows a static initial state without invented packets or backlog", () => {
    const [initial] = states("steady", 0);
    const markup = render(initial, null, true);
    expect(markup.match(/data-backlog="0"/g)).toHaveLength(3);
    expect(markup).not.toContain('data-flow=');
    expect(markup).toContain("Topic");
  });

  it("routes failed direct calls and retains copies for a stopped subscriber", () => {
    const all = states("slow", downTo + 1);
    const direct = render(all[downFrom], all[downFrom - 1], false);
    const topic = render(all[downTo], all[downTo - 1], true);
    expect(direct).toContain('data-flow="failed-call" data-subscriber="1"');
    expect(direct).toContain('data-flow="delivery" data-subscriber="2"');
    expect(topic).toContain('data-flow="copy" data-subscriber="1"');
    expect(topic).toContain('data-backlog="8"');
    expect(topic).not.toContain('data-flow="delivery" data-subscriber="1"');
    const recovered = render(all[downTo + 1], all[downTo], true);
    expect(recovered).toContain('data-flow="delivery" data-subscriber="1"');
    expect(recovered).toContain('data-backlog="6"');
  });

  it("fans out only to existing subscriptions and does not fabricate pending direct calls", () => {
    const all = states("add", joinStep + redeploySteps);
    const before = render(all[joinStep - 1], all[joinStep - 2], true);
    expect(before).toContain('data-subscriber="4" data-status="absent"');
    expect(before).not.toContain('data-flow="copy" data-subscriber="4"');
    expect(before).not.toContain('data-route="4"');
    const joined = render(all[joinStep], all[joinStep - 1], true);
    expect(joined).toContain('data-flow="copy" data-subscriber="4"');
    const pending = render(all[joinStep], all[joinStep - 1], false);
    expect(pending).toContain('data-subscriber="4" data-status="pending"');
    expect(pending).not.toContain('data-route="4"');
    expect(pending).not.toContain('data-flow="failed-call" data-subscriber="4"');
    const wired = render(all[joinStep + redeploySteps], all[joinStep + redeploySteps - 1], false);
    expect(wired).toContain('data-flow="delivery" data-subscriber="4"');
  });

  it("shows backlog draining without new copies after publishing ends", () => {
    const all = states("slow", publishWindow + 1);
    const markup = render(all[publishWindow + 1], all[publishWindow], true);
    expect(markup).not.toContain('data-flow="publish"');
    expect(markup).not.toContain('data-flow="copy"');
    expect(markup).toContain('data-flow="delivery" data-subscriber="1"');
  });
});
