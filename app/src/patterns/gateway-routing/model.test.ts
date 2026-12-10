import { describe, expect, it } from "vitest";
import { defaultRoutingConfig, deliver, endpointsToKnow, matches, routingModel, routingScript } from "./model";
import type { RoutingConfig, RoutingScenario } from "./model";

function run(scenario: RoutingScenario, count = routingScript(scenario).length) {
  const config: RoutingConfig = { scenario };
  const states = [routingModel.initial(config)];
  for (let index = 0; index < count; index++) states.push(routingModel.advance(states[index], config));
  return states;
}

const outcomes = (scenario: RoutingScenario, lane: "direct" | "gateway") =>
  run(scenario).map(state => state[lane].last?.outcome ?? null);

describe("gateway routing", () => {
  it("behaves identically with and without the gateway until the backend changes", () => {
    for (const scenario of ["split", "moved", "rollout"] as const) {
      const states = run(scenario, 2);
      expect(states[2].direct.last?.outcome).toBe("ok");
      expect(states[2].gateway).toEqual(states[2].direct);
      expect(states[2].changes).toBe(0);
    }
  });

  it("keeps every request on the intended backend when a service is split and only one rule changes", () => {
    expect(outcomes("split", "gateway")).toEqual([null, "ok", "ok", null, "ok", "ok", "ok"]);
    expect(outcomes("split", "direct")).toEqual([null, "ok", "ok", null, "notFound", "ok", "notFound"]);
    const done = run("split").at(-1);
    expect(done?.gatewayRules.map(rule => rule.target)).toEqual(["catalog", "reviews", "cart", "orders"]);
    expect(done?.changedRule).toBe(1);
    expect(done?.clientRules.map(rule => rule.target)).toEqual(["catalog", "catalog", "cart", "orders"]);
    expect(endpointsToKnow(done?.gatewayRules ?? [])).toBe(4);
  });

  it("reaches a moved backend through the gateway while the old address no longer answers", () => {
    expect(outcomes("moved", "gateway")).toEqual([null, "ok", "ok", null, "ok", "ok", "ok"]);
    expect(outcomes("moved", "direct")).toEqual([null, "ok", "ok", null, "unreachable", "ok", "unreachable"]);
    expect(run("moved").at(-1)?.backends.map(item => item.status)).toEqual(["active", "active", "retired", "active"]);
  });

  it("switches versions and rolls back with a rule edit, while an unchanged client stays on the old version", () => {
    expect(outcomes("rollout", "gateway")).toEqual([null, "ok", "ok", null, "ok", null, "ok"]);
    expect(outcomes("rollout", "direct")).toEqual([null, "ok", "ok", null, "stale", null, "ok"]);
    const done = run("rollout").at(-1);
    expect(done?.changes).toBe(2);
    expect(done?.direct).toMatchObject({ requests: 4, missed: 1 });
    expect(done?.gateway).toMatchObject({ requests: 4, missed: 0 });
  });

  it("clears the last delivery on a change without counting it as a request", () => {
    const [, , , change] = run("split");
    expect(change.event?.kind).toBe("change");
    expect(change.direct).toEqual({ requests: 2, missed: 0, last: null });
    expect(change.changes).toBe(1);
  });

  it("completes after the last scripted step and ignores further advances", () => {
    const states = run("split", 7);
    expect(states.map(state => state.complete)).toEqual([false, false, false, false, false, false, true, true]);
    expect(states[7]).toBe(states[6]);
  });

  it("is deterministic and restarts from identical initial state", () => {
    expect(run("moved")).toEqual(run("moved"));
    expect(routingModel.initial(defaultRoutingConfig)).toEqual(run("split", 0)[0]);
  });

  it("uses the first matching rule, so a wildcard placed first shadows a specific rule", () => {
    const backends = run("split", 0)[0].backends;
    const rules = [{ pattern: "/reviews*", target: "catalog" }, { pattern: "/reviews/top*", target: "reviews" }] as const;
    expect(deliver(rules, backends, "/reviews/top/1", "reviews")).toMatchObject({ target: "catalog", ruleIndex: 0 });
    expect(deliver([...rules].reverse(), backends, "/reviews/top/1", "catalog")).toMatchObject({ ruleIndex: 0, target: "reviews" });
    expect(deliver([], backends, "/x", "catalog")).toMatchObject({ target: null, ruleIndex: null, outcome: "unreachable" });
  });

  it("matches exact paths and trailing wildcards", () => {
    expect(matches("/cart*", "/cart/7")).toBe(true);
    expect(matches("/cart", "/cart/7")).toBe(false);
    expect(matches("/cart", "/cart")).toBe(true);
  });
});
