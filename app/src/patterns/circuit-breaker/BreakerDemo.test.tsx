import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BreakerDiagram } from "./BreakerDemo";
import { breakerCopy } from "./copy";
import { defaultBreakerSettings, type Circuit, type Outcome } from "./model";

function renderLane(circuit: Circuit | undefined, attempts: readonly Outcome[], language: "en" | "ja" = "en") {
  return renderToStaticMarkup(<BreakerDiagram circuit={circuit} attempts={attempts} attemptedPhase={circuit?.phase ?? null}
    retry={attempts.length > 1} step={6} backendDown settings={defaultBreakerSettings} text={breakerCopy[language]} />);
}

describe("breaker diagram", () => {
  it("shows a direct round trip without a switch or rejection branch", () => {
    const markup = renderLane(undefined, ["failure"]);
    expect(markup).toContain('data-request-flow="baseline"');
    expect(markup).toContain('class="route breaker-outbound"');
    expect(markup).toContain('class="route breaker-return"');
    expect(markup).toContain('class="breaker-particle bad"');
    expect(markup).not.toContain("breaker-switch");
    expect(markup).not.toContain("failure-route");
  });

  it("branches an open circuit away from the API without an API response", () => {
    const markup = renderLane({ phase: "open", remaining: 1 }, ["blocked"]);
    expect(markup).toContain('class="breaker-switch" data-phase="open"');
    expect(markup).toContain('class="route failure-route"');
    expect(markup).toContain("Blocked here");
    expect(markup).toContain("1 / 2 steps left");
    expect(markup).not.toContain("breaker-return");
    expect(markup).not.toContain('class="breaker-particle bad"');
  });

  it("keeps the probe path and Japanese phase/action labels", () => {
    const markup = renderLane({ phase: "half-open" }, ["failure"], "ja");
    expect(markup).toContain('class="breaker-switch" data-phase="half-open"');
    expect(markup).toContain('class="route breaker-outbound breaker-probe"');
    expect(markup).toContain("半開");
    expect(markup).toContain("自動で1件だけ試す");
    expect(markup).toContain('class="breaker-particle wait breaker-numbered"');
    expect(markup).toContain('class="breaker-particle bad"');
  });
});
