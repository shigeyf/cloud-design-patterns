import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RoutingScene } from "./RoutingScene";
import { routingModel } from "./model";
import type { RoutingScenario } from "./model";

function stateAt(scenario: RoutingScenario, step: number) {
  const config = { scenario };
  let state = routingModel.initial(config);
  for (let i = 0; i < step; i++) state = routingModel.advance(state, config);
  return state;
}

const scene = (scenario: RoutingScenario, step: number, kind: "direct" | "gateway") =>
  renderToStaticMarkup(<RoutingScene kind={kind} state={stateAt(scenario, step)} />);

describe("routing scene", () => {
  it("highlights each lane's actual destination after a split and a rollback", () => {
    expect(scene("split", 4, "direct")).toContain('data-active-target="catalog"');
    expect(scene("split", 4, "gateway")).toContain('data-active-target="reviews"');
    expect(scene("rollout", 4, "gateway")).toContain('data-active-target="catalogV2"');
    expect(scene("rollout", 6, "gateway")).toContain('data-active-target="catalogV1"');
  });

  it("uses the selected backend rail as the connected packet path", () => {
    const markup = scene("split", 4, "gateway");
    const rail = markup.match(/d="([^"]+)" data-route="reviews"/)?.[1];
    const highlighted = markup.match(/d="([^"]+)" data-active-target="reviews"/)?.[1];
    expect(rail).toBe("M65 182 L180 182 L278 182 L278 302 L365 302");
    expect(highlighted).toBe(rail);
    expect(markup).toContain(`offset-path:path(&#x27;${rail}&#x27;)`);
    expect(scene("split", 4, "direct")).toContain("M65 182 L278 182");
  });

  it("shows a response for a 404 or stale version, but not for an unreachable server", () => {
    expect(scene("split", 4, "direct")).toContain('data-packet="response"');
    expect(scene("rollout", 4, "direct")).toContain('gateway-routing-response-stale');
    const unreachable = scene("moved", 4, "direct");
    expect(unreachable).toContain('data-active-target="orders"');
    expect(unreachable).toContain('data-packet="request"');
    expect(unreachable).not.toContain('data-packet="response"');
  });

  it("clears the active route on a configuration change", () => {
    const changed = scene("split", 3, "gateway");
    expect(changed).not.toContain("data-active-target");
    expect(changed).not.toContain("data-packet");
    expect(changed).toContain('data-route="reviews"');
  });
});
