import type { StepModel } from "../../simulation/useSimulation";

export type Condition = "healthy" | "slow" | "failing";
export type Policy = "partial" | "strict";
export type ClientStyle = "sequential" | "parallel";
export type AggregationConfig = { condition: Condition; policy: Policy; clientStyle: ClientStyle };
export type ServiceId = "order" | "shipment" | "profile";
export type CallOutcome = "ok" | "timeout" | "error";
export type SegmentKind = "slow" | "fast" | "work" | "wait";
export type Segment = { kind: SegmentKind; from: number; to: number };
export type Call = { id: ServiceId; start: number; end: number; outcome: CallOutcome; segments: readonly Segment[] };
export type GatewayResponse = "full" | "partial" | "error";

export type DirectPlan = { calls: readonly Call[]; settled: number; parts: number };
export type GatewayPlan = {
  request: { segments: readonly Segment[] };
  calls: readonly Call[];
  slowest: ServiceId;
  waitEnd: number;
  settled: number;
  parts: number;
  response: GatewayResponse;
};
export type Plan = { direct: DirectPlan; gateway: GatewayPlan; horizon: number };
export type AggregationState = { step: number; clock: number; complete: boolean };

export const services: readonly ServiceId[] = ["order", "shipment", "profile"];
export const defaultAggregationConfig: AggregationConfig = { condition: "healthy", policy: "partial", clientStyle: "sequential" };

// All times are virtual milliseconds. Round-trip times over the slow and fast links are fixed so the lanes stay comparable.
export const slowRtt = 300;
export const fastRtt = 20;
export const timeout = 600;
export const stepSize = 100;
const work: Record<ServiceId, number> = { order: 60, shipment: 100, profile: 40 };
const slowShipmentWork = 900;

function workFor(id: ServiceId, condition: Condition) {
  return id === "shipment" && condition === "slow" ? slowShipmentWork : work[id];
}

function makeCall(id: ServiceId, start: number, condition: Condition, rtt: number, link: "slow" | "fast"): Call {
  const half = rtt / 2;
  const duration = rtt + workFor(id, condition);
  const head: Segment = { kind: link, from: start, to: start + half };
  if (duration > timeout) {
    return { id, start, end: start + timeout, outcome: "timeout", segments: [head, { kind: "work", from: start + half, to: start + timeout }] };
  }
  const end = start + duration;
  return {
    id, start, end, outcome: id === "profile" && condition === "failing" ? "error" : "ok",
    segments: [head, { kind: "work", from: start + half, to: end - half }, { kind: link, from: end - half, to: end }],
  };
}

function planDirect({ condition, clientStyle }: AggregationConfig): DirectPlan {
  let cursor = 0;
  const calls = services.map(id => {
    const call = makeCall(id, clientStyle === "sequential" ? cursor : 0, condition, slowRtt, "slow");
    cursor = call.end;
    return call;
  });
  return { calls, settled: Math.max(...calls.map(call => call.end)), parts: calls.filter(call => call.outcome === "ok").length };
}

function planGateway({ condition, policy }: AggregationConfig): GatewayPlan {
  const half = slowRtt / 2;
  const calls = services.map(id => makeCall(id, half, condition, fastRtt, "fast"));
  const waitEnd = Math.max(...calls.map(call => call.end));
  const settled = waitEnd + half;
  const failed = calls.some(call => call.outcome !== "ok");
  const response: GatewayResponse = !failed ? "full" : policy === "strict" ? "error" : "partial";
  const slowest = calls.reduce((worst, call) => call.end > worst.end ? call : worst).id;
  return {
    request: { segments: [{ kind: "slow", from: 0, to: half }, { kind: "wait", from: half, to: waitEnd }, { kind: "slow", from: waitEnd, to: settled }] },
    calls, slowest, waitEnd, settled, response,
    parts: response === "error" ? 0 : calls.filter(call => call.outcome === "ok").length,
  };
}

export function planAggregation(config: AggregationConfig): Plan {
  const direct = planDirect(config);
  const gateway = planGateway(config);
  const horizon = Math.ceil(Math.max(direct.settled, gateway.settled) / stepSize) * stepSize;
  return { direct, gateway, horizon };
}

export type LaneView = { sent: number; parts: number; settled: number | null };

export function directView(plan: DirectPlan, clock: number): LaneView {
  return {
    sent: plan.calls.filter(call => call.start < clock).length,
    parts: plan.calls.filter(call => call.outcome === "ok" && call.end <= clock).length,
    settled: clock >= plan.settled ? plan.settled : null,
  };
}

export function gatewayView(plan: GatewayPlan, clock: number): LaneView {
  const settled = clock >= plan.settled;
  return { sent: clock > 0 ? 1 : 0, parts: settled ? plan.parts : 0, settled: settled ? plan.settled : null };
}

export const aggregationModel: StepModel<AggregationConfig, AggregationState> = {
  initial: () => ({ step: 0, clock: 0, complete: false }),
  isComplete: state => state.complete,
  advance(previous, config) {
    if (previous.complete) return previous;
    const { horizon } = planAggregation(config);
    const step = previous.step + 1;
    const clock = Math.min(step * stepSize, horizon);
    return { step, clock, complete: clock >= horizon };
  },
};
