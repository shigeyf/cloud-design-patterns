import type { StepModel } from "../../simulation/useSimulation";

export type LegacyChange = "stable" | "renamed" | "status-added";
export type AclConfig = { change: LegacyChange; features: number };
export const defaultAclConfig: AclConfig = { change: "renamed", features: 4 };
export const maxFeatures = 4;

export const consumers = [
  { id: "orders", reads: ["CUST_NM", "ORD_ST", "ORD_DT"] },
  { id: "invoice", reads: ["CUST_NM", "AMT"] },
  { id: "shipping", reads: ["ORD_ST"] },
  { id: "report", reads: ["AMT", "ORD_DT"] },
] as const;
export type ConsumerId = typeof consumers[number]["id"];

export const domainName = {
  CUST_NM: "customerName", ORD_ST: "status", AMT: "total", ORD_DT: "orderedOn",
} as const;
export type LegacyField = keyof typeof domainName;

export type AclPhase = "ready" | "request" | "response" | "use" | "change" | "fix";
const phases: readonly AclPhase[] = ["ready", "request", "response", "use", "change", "fix"];
export const phaseAt = (step: number): AclPhase => phases[Math.min(step, phases.length - 1)];

export type AclState = { step: number; lastStep: number };
const lastStepOf = (change: LegacyChange) => change === "stable" ? 3 : 5;

export const aclModel: StepModel<AclConfig, AclState> = {
  initial: ({ change }) => ({ step: 0, lastStep: lastStepOf(change) }),
  advance: (previous, config) => ({ ...previous, step: Math.min(previous.step + 1, lastStepOf(config.change)) }),
  isComplete: state => state.step >= state.lastStep,
};

const changedField: Record<LegacyChange, LegacyField | null> = { stable: null, renamed: "CUST_NM", "status-added": "ORD_ST" };

export function affectedFeatures({ change, features }: AclConfig) {
  const field = changedField[change];
  return field ? consumers.slice(0, features).filter(({ reads }) => (reads as readonly string[]).includes(field)) : [];
}

export type FeatureState = "waiting" | "working" | "broken" | "fixed" | "shielded";
export type BoundaryState = "idle" | "translating" | "failed" | "updated";

export type LaneOutcome = {
  spots: number;
  broken: number;
  edited: number;
  features: readonly { id: ConsumerId; state: FeatureState }[];
  boundary: BoundaryState | null;
};

export function evaluateLane(config: AclConfig, step: number, layered: boolean): LaneOutcome {
  const affected = affectedFeatures(config);
  const changed = step >= 4 && config.change !== "stable";
  const features = consumers.slice(0, config.features).map(({ id }) => {
    const hit = affected.some(item => item.id === id);
    const state: FeatureState = step < 3 ? "waiting"
      : !changed || !hit ? "working"
      : layered ? "shielded"
      : step === 4 ? "broken" : "fixed";
    return { id, state };
  });
  const boundary: BoundaryState = step === 1 || step === 2 ? "translating"
    : changed ? (step === 4 ? "failed" : "updated") : "idle";
  return {
    spots: layered ? 1 : config.features,
    broken: changed && !layered && step === 4 ? affected.length : 0,
    edited: step >= 5 && config.change !== "stable" ? (layered ? 1 : affected.length) : 0,
    features,
    boundary: layered ? boundary : null,
  };
}

export type Field = { name: string; value: string; changed?: boolean };
export type Payload = { kind: "domainRequest" | "legacyRequest" | "legacyResponse" | "domainResponse" | "rejected"; fields: readonly Field[] };

const field = (name: string, value: string, changed?: boolean): Field => ({ name, value, changed });

function legacyResponse(change: LegacyChange, changed: boolean): Field[] {
  if (changed && change === "status-added") {
    return [field("CUST_NM", "SATO HANA"), field("ORD_ST", "07", true), field("AMT", "000980"), field("ORD_DT", "20260116")];
  }
  return [
    field(changed && change === "renamed" ? "CUSTOMER_NAME" : "CUST_NM", "YAMADA TARO", changed && change === "renamed"),
    field("ORD_ST", "03"), field("AMT", "001250"), field("ORD_DT", "20260115"),
  ];
}

function domainResponse(change: LegacyChange, changed: boolean): Field[] {
  return changed && change === "status-added"
    ? [field("customerName", "Sato Hana"), field("status", "processing", true), field("total", "9.80"), field("orderedOn", "2026-01-16")]
    : [field("customerName", "Yamada Taro"), field("status", "shipped"), field("total", "12.50"), field("orderedOn", "2026-01-15")];
}

export function payloadsFor(config: AclConfig, step: number, layered: boolean): Payload[] {
  const { change } = config;
  const changed = step >= 4 && change !== "stable";
  const legacyRequest: Payload = { kind: "legacyRequest", fields: [field("ORD_NO", "0001042")] };
  switch (phaseAt(step)) {
    case "ready": return [];
    case "request": return layered
      ? [{ kind: "domainRequest", fields: [field("orderId", "1042")] }, legacyRequest]
      : [legacyRequest];
    case "response": return layered
      ? [{ kind: "legacyResponse", fields: legacyResponse(change, false) }, { kind: "domainResponse", fields: domainResponse(change, false) }]
      : [{ kind: "legacyResponse", fields: legacyResponse(change, false) }];
    case "use": return [{ kind: layered ? "domainResponse" : "legacyResponse", fields: layered ? domainResponse(change, false) : legacyResponse(change, false) }];
    case "change": return layered
      ? [{ kind: "legacyResponse", fields: legacyResponse(change, true) }, { kind: "rejected", fields: [] }]
      : [{ kind: "legacyResponse", fields: legacyResponse(change, true) }];
    case "fix": return layered
      ? [{ kind: "legacyResponse", fields: legacyResponse(change, true) }, { kind: "domainResponse", fields: domainResponse(change, changed) }]
      : [{ kind: "legacyResponse", fields: legacyResponse(change, true) }];
  }
}
