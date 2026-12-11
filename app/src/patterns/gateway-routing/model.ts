import type { StepModel } from "../../simulation/useSimulation";

export type RoutingScenario = "split" | "moved" | "rollout";
export type RoutingConfig = { scenario: RoutingScenario };
export type BackendId = "catalog" | "catalogV1" | "catalogV2" | "cart" | "orders" | "ordersNew" | "reviews";
export type BackendStatus = "pending" | "active" | "retired";
export type Backend = { id: BackendId; address: string; status: BackendStatus; serves: readonly string[] };
export type Rule = { pattern: string; target: BackendId };
export type ChangeKey = "split" | "moved" | "cutover" | "rollback";
export type Outcome = "ok" | "notFound" | "unreachable" | "stale";

type World = { backends: readonly Backend[]; rules: readonly Rule[] };
export type RoutingEvent =
  | { kind: "request"; path: string; intended: BackendId }
  | { kind: "change"; key: ChangeKey; apply: (world: World) => World & { changedRule: number } };

export type Delivery = { path: string; intended: BackendId; target: BackendId | null; ruleIndex: number | null; outcome: Outcome };
export type LaneState = { requests: number; missed: number; last: Delivery | null };
export type RoutingState = {
  step: number;
  complete: boolean;
  event: RoutingEvent | null;
  backends: readonly Backend[];
  gatewayRules: readonly Rule[];
  clientRules: readonly Rule[];
  changedRule: number | null;
  changes: number;
  direct: LaneState;
  gateway: LaneState;
};

export const defaultRoutingConfig: RoutingConfig = { scenario: "split" };

const backend = (id: BackendId, address: string, serves: readonly string[], status: BackendStatus = "active"): Backend =>
  ({ id, address, status, serves });
const retarget = (rules: readonly Rule[], pattern: string, target: BackendId) =>
  rules.map(rule => rule.pattern === pattern ? { ...rule, target } : rule);
const update = (backends: readonly Backend[], id: BackendId, patch: Partial<Backend>) =>
  backends.map(item => item.id === id ? { ...item, ...patch } : item);
const ruleIndex = (rules: readonly Rule[], pattern: string) => rules.findIndex(rule => rule.pattern === pattern);

function rerouted(
  { backends, rules }: World, patch: (backends: readonly Backend[]) => readonly Backend[], pattern: string, target: BackendId,
) {
  return { backends: patch(backends), rules: retarget(rules, pattern, target), changedRule: ruleIndex(rules, pattern) };
}

const shop = [
  { pattern: "/products*", target: "catalog" },
  { pattern: "/cart*", target: "cart" },
  { pattern: "/orders*", target: "orders" },
] as const satisfies readonly Rule[];

type ScenarioDefinition = { backends: readonly Backend[]; rules: readonly Rule[]; script: readonly RoutingEvent[] };

const scenarios: Record<RoutingScenario, ScenarioDefinition> = {
  split: {
    backends: [
      backend("catalog", "catalog.internal", ["/products*", "/reviews*"]),
      backend("cart", "cart.internal", ["/cart*"]),
      backend("orders", "orders.internal", ["/orders*"]),
      backend("reviews", "reviews.internal", [], "pending"),
    ],
    rules: [shop[0], { pattern: "/reviews*", target: "catalog" }, shop[1], shop[2]],
    script: [
      { kind: "request", path: "/products/42", intended: "catalog" },
      { kind: "request", path: "/reviews/42", intended: "catalog" },
      {
        kind: "change", key: "split",
        apply: world => rerouted(world, backends => update(update(backends, "catalog", { serves: ["/products*"] }), "reviews",
          { status: "active", serves: ["/reviews*"] }), "/reviews*", "reviews"),
      },
      { kind: "request", path: "/reviews/42", intended: "reviews" },
      { kind: "request", path: "/cart/7", intended: "cart" },
      { kind: "request", path: "/reviews/42", intended: "reviews" },
    ],
  },
  moved: {
    backends: [
      backend("catalog", "catalog.internal", ["/products*"]),
      backend("cart", "cart.internal", ["/cart*"]),
      backend("orders", "orders-a.internal", ["/orders*"]),
      backend("ordersNew", "orders-b.internal", [], "pending"),
    ],
    rules: shop,
    script: [
      { kind: "request", path: "/orders/1001", intended: "orders" },
      { kind: "request", path: "/cart/7", intended: "cart" },
      {
        kind: "change", key: "moved",
        apply: world => rerouted(world, backends => update(update(backends, "orders", { status: "retired", serves: [] }), "ordersNew",
          { status: "active", serves: ["/orders*"] }), "/orders*", "ordersNew"),
      },
      { kind: "request", path: "/orders/1001", intended: "ordersNew" },
      { kind: "request", path: "/products/42", intended: "catalog" },
      { kind: "request", path: "/orders/1001", intended: "ordersNew" },
    ],
  },
  rollout: {
    backends: [
      backend("catalogV1", "catalog-v1.internal", ["/products*"]),
      backend("catalogV2", "catalog-v2.internal", [], "pending"),
      backend("cart", "cart.internal", ["/cart*"]),
      backend("orders", "orders.internal", ["/orders*"]),
    ],
    rules: [{ pattern: "/products*", target: "catalogV1" }, shop[1], shop[2]],
    script: [
      { kind: "request", path: "/products/42", intended: "catalogV1" },
      { kind: "request", path: "/products/42", intended: "catalogV1" },
      {
        kind: "change", key: "cutover",
        apply: world => rerouted(world, backends => update(backends, "catalogV2", { status: "active", serves: ["/products*"] }),
          "/products*", "catalogV2"),
      },
      { kind: "request", path: "/products/42", intended: "catalogV2" },
      { kind: "change", key: "rollback", apply: world => rerouted(world, backends => backends, "/products*", "catalogV1") },
      { kind: "request", path: "/products/42", intended: "catalogV1" },
    ],
  },
};

export const routingScript = (scenario: RoutingScenario) => scenarios[scenario].script;

export function matches(pattern: string, path: string) {
  return pattern.endsWith("*") ? path.startsWith(pattern.slice(0, -1)) : path === pattern;
}

// Rules are evaluated top to bottom and the first match wins, so a specific rule must precede a wildcard.
export function deliver(rules: readonly Rule[], backends: readonly Backend[], path: string, intended: BackendId): Delivery {
  const index = rules.findIndex(rule => matches(rule.pattern, path));
  const target = backends.find(item => item.id === rules[index]?.target);
  const outcome: Outcome = !target || target.status !== "active" ? "unreachable"
    : !target.serves.some(pattern => matches(pattern, path)) ? "notFound"
    : target.id === intended ? "ok" : "stale";
  return { path, intended, target: target?.id ?? null, ruleIndex: index < 0 ? null : index, outcome };
}

export const endpointsToKnow = (rules: readonly Rule[]) => new Set(rules.map(rule => rule.target)).size;

function record(lane: LaneState, delivery: Delivery | null): LaneState {
  return delivery
    ? { requests: lane.requests + 1, missed: lane.missed + (delivery.outcome === "ok" ? 0 : 1), last: delivery }
    : { ...lane, last: null };
}

export const routingModel: StepModel<RoutingConfig, RoutingState> = {
  initial({ scenario }) {
    const { backends, rules } = scenarios[scenario];
    return {
      step: 0, complete: false, event: null, backends, gatewayRules: rules, clientRules: rules, changedRule: null, changes: 0,
      direct: { requests: 0, missed: 0, last: null }, gateway: { requests: 0, missed: 0, last: null },
    };
  },
  isComplete: state => state.complete,
  advance(previous, { scenario }) {
    const { script } = scenarios[scenario];
    const event = script[previous.step];
    if (!event) return previous;

    const step = previous.step + 1;
    const common = { step, complete: step === script.length, event };
    if (event.kind === "change") {
      const { backends, rules, changedRule } = event.apply({ backends: previous.backends, rules: previous.gatewayRules });
      return {
        ...previous, ...common, backends, gatewayRules: rules, changedRule, changes: previous.changes + 1,
        direct: record(previous.direct, null), gateway: record(previous.gateway, null),
      };
    }
    return {
      ...previous, ...common,
      direct: record(previous.direct, deliver(previous.clientRules, previous.backends, event.path, event.intended)),
      gateway: record(previous.gateway, deliver(previous.gatewayRules, previous.backends, event.path, event.intended)),
    };
  },
};
