import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AggregationScene } from "./AggregationScene";
import { aggregationCopy } from "./copy";
import { defaultAggregationConfig, planAggregation } from "./model";

const plan = planAggregation(defaultAggregationConfig);
const renderScene = (kind: "direct" | "gateway", reducedMotion: boolean) => renderToStaticMarkup(
  <AggregationScene kind={kind} plan={plan} clock={100} previous={0} text={aggregationCopy.en} reducedMotion={reducedMotion} />,
);

describe("aggregation scene motion", () => {
  it.each(["direct", "gateway"] as const)("renders trips in the %s lane unless the app disables motion", kind => {
    const animated = renderScene(kind, false);
    expect(animated).toContain("gateway-aggregation-trip");
    expect(animated).toContain("gateway-aggregation-static");

    const still = renderScene(kind, true);
    expect(still).not.toContain("gateway-aggregation-trip");
    expect(still).toContain("gateway-aggregation-static");
  });

});
