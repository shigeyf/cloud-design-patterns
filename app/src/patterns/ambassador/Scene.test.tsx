import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { copy } from "./copy";
import { ambassadorModel, defaultAmbassadorConfig } from "./model";
import { AmbassadorScene } from "./Scene";
import type { Lane } from "./model";

const first = ambassadorModel.advance(ambassadorModel.initial(defaultAmbassadorConfig), defaultAmbassadorConfig);
const second = ambassadorModel.advance(first, defaultAmbassadorConfig);

function render(lane: Lane, reducedMotion = false) {
  return renderToStaticMarkup(<AmbassadorScene lane={lane} last={second.calls.at(-1)} step={second.step}
    text={copy.en} reducedMotion={reducedMotion} />);
}

describe("ambassador scene", () => {
  it("shows one direct request and its failed response without a proxy", () => {
    const markup = render("direct");
    expect(markup).toContain('data-request-flow="baseline"');
    expect(markup.match(/class="ambassador-packet(?: ambassador-packet-return)?"/g)).toHaveLength(2);
    expect(markup).toContain('data-status="503"');
    expect(markup).not.toContain('data-kind="gateway"');
  });

  it("shows the local call and each remote retry response in order", () => {
    const markup = render("ambassador");
    expect(markup).toContain('data-kind="gateway"');
    expect(markup).toContain("Co-located on the same host");
    expect(markup.match(/class="ambassador-packet(?: ambassador-packet-return)?"/g)).toHaveLength(6);
    expect(markup.match(/data-status="(?:200|503)"/g)).toEqual([
      'data-status="200"', 'data-status="503"', 'data-status="200"',
    ]);
    expect(markup).toContain("--n:5");
  });

  it("retains labels and static outcome while animation is disabled", () => {
    const markup = render("ambassador", true);
    expect(markup).not.toContain('class="ambassador-packet');
    expect(markup).toContain('data-state="good"');
    expect(markup).toContain("Retry and logging");
  });
});
