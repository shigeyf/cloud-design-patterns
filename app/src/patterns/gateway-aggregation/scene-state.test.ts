import { describe, expect, it } from "vitest";
import { defaultAggregationConfig, planAggregation } from "./model";
import { callPacket, callState, callTrips, gatewayPacket, tripFrames } from "./scene-state";

describe("aggregation scene", () => {
  it("shows requests and responses only during their actual trip", () => {
    const call = planAggregation(defaultAggregationConfig).direct.calls[0];
    expect(callPacket(call, 0)).toBeNull();
    expect(callPacket(call, 75)).toMatchObject({ direction: "request", progress: .5 });
    expect(callPacket(call, 200)).toBeNull();
    expect(callPacket(call, 285)).toMatchObject({ direction: "response", progress: .5, failed: false });
    expect(callPacket(call, call.end)).toBeNull();
  });

  it("does not invent a timeout response or reveal a failure before it occurs", () => {
    const call = planAggregation({ ...defaultAggregationConfig, condition: "slow" }).gateway.calls[1];
    expect(callState(call, call.end - 1)).toBe("wait");
    expect(callState(call, call.end)).toBe("bad");
    expect(callTrips(call)).toHaveLength(1);
    expect(callPacket(call, call.end - 1)).toBeNull();
  });

  it("returns an aggregated error only after the gateway finishes waiting", () => {
    const gateway = planAggregation({ ...defaultAggregationConfig, condition: "failing", policy: "strict" }).gateway;
    expect(gatewayPacket(gateway, gateway.waitEnd - 1)).toBeNull();
    expect(gatewayPacket(gateway, gateway.waitEnd)).toMatchObject({ direction: "response", failed: true, progress: 0 });
    expect(gatewayPacket(gateway, gateway.settled)).toBeNull();
  });

  it("includes fast trips that start and end between simulation steps", () => {
    const call = planAggregation(defaultAggregationConfig).gateway.calls[2];
    expect(tripFrames(callTrips(call), 100, 200)).toMatchObject([{ direction: "request", startProgress: 0, endProgress: 1 }]);
    expect(tripFrames(callTrips(call), 200, 300)).toMatchObject([{ direction: "response" }]);
    expect(tripFrames(callTrips(call), 300, 400)).toEqual([]);
    const direct = planAggregation(defaultAggregationConfig).direct.calls[0];
    expect(tripFrames(callTrips(direct), 100, 200)).toMatchObject([{ direction: "request", startProgress: 2 / 3, endProgress: 1 }]);
  });
});
