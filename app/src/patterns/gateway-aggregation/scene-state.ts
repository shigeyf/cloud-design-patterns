import type { Call, GatewayPlan } from "./model";

export type Packet = { direction: "request" | "response"; progress: number; failed: boolean };
export type Trip = { direction: Packet["direction"]; from: number; to: number; failed: boolean };
export type TripFrame = Trip & { startProgress: number; endProgress: number; continues: boolean };

function progress(clock: number, from: number, to: number) {
  return (clock - from) / (to - from);
}

export function callPacket(call: Call, clock: number): Packet | null {
  const first = call.segments[0];
  const last = call.segments.at(-1)!;
  if (clock > first.from && clock < first.to) {
    return { direction: "request", progress: progress(clock, first.from, first.to), failed: false };
  }
  if (last !== first && last.kind === first.kind && clock >= last.from && clock < last.to) {
    return { direction: "response", progress: progress(clock, last.from, last.to), failed: call.outcome !== "ok" };
  }
  return null;
}

export function gatewayPacket(plan: GatewayPlan, clock: number): Packet | null {
  const [request] = plan.request.segments;
  if (clock > request.from && clock < request.to) {
    return { direction: "request", progress: progress(clock, request.from, request.to), failed: false };
  }
  if (clock >= plan.waitEnd && clock < plan.settled) {
    return { direction: "response", progress: progress(clock, plan.waitEnd, plan.settled), failed: plan.response === "error" };
  }
  return null;
}

export function callState(call: Call, clock: number): "good" | "wait" | "bad" | undefined {
  if (clock >= call.end) return call.outcome === "ok" ? "good" : "bad";
  if (clock >= call.segments[0].to) return "wait";
  return undefined;
}

export function callTrips(call: Call): Trip[] {
  const first = call.segments[0];
  const last = call.segments.at(-1)!;
  const trips: Trip[] = [{ direction: "request", from: first.from, to: first.to, failed: false }];
  if (last !== first && last.kind === first.kind) {
    trips.push({ direction: "response", from: last.from, to: last.to, failed: call.outcome !== "ok" });
  }
  return trips;
}

export function gatewayTrips(plan: GatewayPlan): Trip[] {
  const request = plan.request.segments[0];
  return [
    { direction: "request", from: request.from, to: request.to, failed: false },
    { direction: "response", from: plan.waitEnd, to: plan.settled, failed: plan.response === "error" },
  ];
}

export function tripFrames(trips: Trip[], previous: number, clock: number): TripFrame[] {
  return trips.filter(trip => trip.from < clock && trip.to > previous && clock > previous).map(trip => ({
    ...trip,
    startProgress: progress(Math.max(previous, trip.from), trip.from, trip.to),
    endProgress: progress(Math.min(clock, trip.to), trip.from, trip.to),
    continues: trip.to > clock,
  }));
}
