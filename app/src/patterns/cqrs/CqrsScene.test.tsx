import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CqrsScene } from "./CqrsScene";
import { cqrsCopy } from "./copy";
import { cqrsModel, defaultCqrsConfig } from "./model";

const config = { ...defaultCqrsConfig, scenario: "readAfterWrite" as const };
const first = cqrsModel.advance(cqrsModel.initial(config), config);
const second = cqrsModel.advance(first, config);
const third = cqrsModel.advance(second, config);

function render(state: typeof first, split = true, reducedMotion = false, language: "en" | "ja" = "en") {
  return renderToStaticMarkup(<CqrsScene lane={split ? state.split : state.single} step={state.step}
    split={split} lag={config.lag} text={cqrsCopy[language]} reducedMotion={reducedMotion} />);
}

describe("CQRS scene", () => {
  it("shows actual arrivals and stale responses without projecting pending writes", () => {
    const markup = render(first);
    expect(markup).toContain('data-traffic="command" data-count="1"');
    expect(markup).toContain('data-traffic="query" data-count="1"');
    expect(markup).toContain('data-traffic="stale" data-count="1"');
    expect(markup).not.toContain('data-traffic="projection"');
    expect(markup).toContain("1 version behind");
  });

  it("shows projection only when applied and no command when none arrived", () => {
    const markup = render(third);
    expect(markup).toContain('data-traffic="projection" data-count="1"');
    expect(markup).toContain('data-traffic="response" data-count="1"');
    expect(markup).not.toContain('data-traffic="command"');
    expect(markup).not.toContain('data-traffic="stale"');
  });

  it("keeps the single model free of projection and reports responses", () => {
    const markup = render(first, false);
    expect(markup).toContain('data-request-flow="baseline"');
    expect(markup).not.toContain("cq-track-projection");
    expect(markup.match(/data-traffic="response"/g)).toHaveLength(2);
  });

  it("retains Japanese state information with reduced motion and no packets", () => {
    const markup = render(first, true, true, "ja");
    expect(markup).not.toContain("data-traffic=");
    expect(markup).toContain("未反映の変更 1 件");
    expect(markup).toContain("最新より 1 版遅れ");
  });
});
