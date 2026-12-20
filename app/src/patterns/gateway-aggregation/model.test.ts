import { describe, expect, it } from "vitest";
import { aggregationModel, defaultAggregationConfig, directView, gatewayView, planAggregation, timeout } from "./model";
import type { AggregationConfig } from "./model";

const config = (overrides: Partial<AggregationConfig>): AggregationConfig => ({ ...defaultAggregationConfig, ...overrides });
const ends = (calls: readonly { end: number }[]) => calls.map(call => call.end);

describe("gateway aggregation timeline", () => {
  it("makes the client pay the slow link for every sequential call but only once through the gateway", () => {
    const { direct, gateway } = planAggregation(config({}));
    expect(ends(direct.calls)).toEqual([360, 760, 1100]);
    expect(direct.settled).toBe(1100);
    expect(ends(gateway.calls)).toEqual([230, 270, 210]);
    expect(gateway.settled).toBe(420);
    expect(gateway.parts).toBe(3);
    expect(gateway.response).toBe("full");
    expect(gateway.slowest).toBe("shipment");
  });

  it("shows that parallel client calls hide most of the latency gap", () => {
    const { direct, gateway } = planAggregation(config({ clientStyle: "parallel" }));
    expect(ends(direct.calls)).toEqual([360, 400, 340]);
    expect(direct.settled).toBeLessThan(gateway.settled);
    expect(planAggregation(config({ clientStyle: "parallel" })).horizon).toBe(500);
  });

  it("caps a slow backend at the timeout, so the gateway latency becomes the slowest backend", () => {
    const { direct, gateway } = planAggregation(config({ condition: "slow" }));
    expect(direct.calls[1]).toMatchObject({ start: 360, end: 360 + timeout, outcome: "timeout" });
    expect(gateway.calls[1]).toMatchObject({ end: 150 + timeout, outcome: "timeout" });
    expect(gateway.waitEnd).toBe(750);
    expect(gateway.settled).toBe(900);
    expect(gateway.slowest).toBe("shipment");
    expect(direct.parts).toBe(2);
  });

  it("returns a partial response or fails the whole response depending on the policy", () => {
    for (const condition of ["slow", "failing"] as const) {
      const partial = planAggregation(config({ condition, policy: "partial" })).gateway;
      const strict = planAggregation(config({ condition, policy: "strict" })).gateway;
      expect([partial.response, partial.parts]).toEqual(["partial", 2]);
      expect([strict.response, strict.parts]).toEqual(["error", 0]);
      expect(strict.settled).toBe(partial.settled);
    }
    expect(planAggregation(config({ condition: "failing" })).gateway.calls[2]).toMatchObject({ outcome: "error", end: 210 });
  });

  it("sends the failing backend's error quickly, unlike a timeout", () => {
    const { direct, gateway } = planAggregation(config({ condition: "failing" }));
    expect(direct.calls[2]).toMatchObject({ start: 760, end: 1100, outcome: "error" });
    expect(gateway.waitEnd).toBe(270);
    expect(direct.parts).toBe(2);
  });

  it("keeps every call's segments contiguous and within its start and end", () => {
    for (const condition of ["healthy", "slow", "failing"] as const) {
      for (const clientStyle of ["sequential", "parallel"] as const) {
        const { direct, gateway } = planAggregation(config({ condition, clientStyle }));
        for (const call of [...direct.calls, ...gateway.calls]) {
          expect(call.segments[0].from).toBe(call.start);
          expect(call.segments.at(-1)?.to).toBe(call.end);
          call.segments.slice(1).forEach((segment, index) => expect(segment.from).toBe(call.segments[index].to));
        }
      }
    }
  });
});

describe("gateway aggregation playback", () => {
  const settings = config({ condition: "slow" });
  const run = () => {
    const states = [aggregationModel.initial(settings)];
    while (!states.at(-1)?.complete) states.push(aggregationModel.advance(states.at(-1)!, settings));
    return states;
  };

  it("advances in fixed virtual steps and clamps the clock at the horizon", () => {
    const states = run();
    const { horizon } = planAggregation(settings);
    expect(states.map(state => state.clock).slice(0, 3)).toEqual([0, 100, 200]);
    expect(states.at(-1)).toMatchObject({ clock: horizon, step: horizon / 100, complete: true });
    expect(aggregationModel.advance(states.at(-1)!, settings)).toBe(states.at(-1));
  });

  it("counts slow-link requests and shows parts only when they have arrived", () => {
    const { direct, gateway } = planAggregation(config({}));
    expect(directView(direct, 0)).toEqual({ sent: 0, parts: 0, settled: null });
    expect(directView(direct, 400)).toEqual({ sent: 2, parts: 1, settled: null });
    expect(directView(direct, 1100)).toEqual({ sent: 3, parts: 3, settled: 1100 });
    expect(gatewayView(gateway, 0).sent).toBe(0);
    expect(gatewayView(gateway, 100)).toEqual({ sent: 1, parts: 0, settled: null });
    expect(gatewayView(gateway, 1100)).toEqual({ sent: 1, parts: 3, settled: 420 });
  });

  it("is deterministic", () => {
    expect(planAggregation(settings)).toEqual(planAggregation(settings));
    expect(run()).toEqual(run());
  });
});
