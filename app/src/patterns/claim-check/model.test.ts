import { describe, expect, it } from "vitest";
import { claimModel, claimSize, defaultClaimSettings, heldInBroker, orphanCount, payloadSize, slowConsumerLag } from "./model";
import type { ClaimConfig, ClaimScenario, ClaimSettings } from "./model";

function run(count: number, scenario: ClaimScenario, settings: Partial<ClaimSettings> = {}) {
  const config: ClaimConfig = { scenario, settings: { ...defaultClaimSettings, ...settings } };
  let state = claimModel.initial(config);
  return Array.from({ length: count }, () => {
    state = claimModel.advance(state, config);
    return state;
  });
}

describe("claim check", () => {
  it("cycles payload sizes from small to the full payload", () => {
    expect([1, 2, 3, 4, 5].map(step => payloadSize(step, 64))).toEqual([8, 16, 32, 64, 8]);
    expect(payloadSize(1, 3)).toBe(1);
  });

  it("rejects only payloads above the limit when sent inline, while the claim lane delivers everything", () => {
    const states = run(4, "mixed");
    expect(states.map(state => state.inline.outcome)).toEqual(["delivered", "delivered", "rejected", "rejected"]);
    expect(states.map(state => state.claim.outcome)).toEqual(["delivered", "delivered", "delivered", "delivered"]);
    expect(states[3].inline).toMatchObject({ processed: 2, rejected: 2, brokerTotal: 24 });
    expect(states[3].claim).toMatchObject({ processed: 4, rejected: 0, brokerTotal: 4 * claimSize, blobs: [] });
  });

  it("accepts a payload exactly at the limit and rejects one unit above it", () => {
    expect(run(4, "mixed", { payload: 24, limit: 24 })[3].inline.outcome).toBe("delivered");
    expect(run(4, "mixed", { payload: 24, limit: 23 })[3].inline.outcome).toBe("rejected");
  });

  it("deletes each blob after the consumer processes it, so storage empties when the consumer keeps up", () => {
    const [first] = run(1, "mixed");
    expect(first.claim.redeemed).toEqual({ sentAt: 1, result: "processed" });
    expect(first.claim.blobs).toEqual([]);
  });

  it("makes the claim fail when the consumer reads after the retention period", () => {
    const states = run(12, "slow");
    expect(states.slice(0, slowConsumerLag).every(state => state.claim.redeemed === null)).toBe(true);
    expect(states[3].claim.redeemed).toEqual({ sentAt: 1, result: "expired" });
    expect(states[3].inline.redeemed).toEqual({ sentAt: 1, result: "processed" });
    expect(states[11].claim).toMatchObject({ processed: 0, expired: 9 });
  });

  it("keeps claims valid when retention covers the consumer lag", () => {
    const states = run(12, "slow", { retention: slowConsumerLag });
    expect(states[11].claim).toMatchObject({ processed: 9, expired: 0 });
    expect(run(4, "slow", { retention: slowConsumerLag - 1 })[3].claim.expired).toBe(1);
  });

  it("holds large payloads in the broker only when they are sent inline", () => {
    const states = run(3, "slow");
    expect(heldInBroker(states[1].inline)).toBe(8 + 16);
    expect(heldInBroker(states[1].claim)).toBe(2 * claimSize);
    expect(heldInBroker(states[2].inline)).toBe(8 + 16);
    expect(heldInBroker(states[2].claim)).toBe(3 * claimSize);
  });

  it("leaves an orphan blob when the producer crashes after storing, until the retention policy removes it", () => {
    const states = run(6, "crash");
    expect(states[2].claim).toMatchObject({ outcome: "crashed", pending: [], crashes: 1 });
    expect(states[2].inline).toMatchObject({ outcome: "crashed", pending: [], crashes: 1, processed: 2 });
    expect([2, 3, 4].map(index => orphanCount(states[index].claim))).toEqual([1, 1, 1]);
    expect(states[5].claim.swept).toBe(1);
    expect(states[5].claim.blobs).toEqual([{ storedAt: 6, orphan: true }]);
    expect(states[5].inline.blobs).toEqual([]);
  });

  it("is deterministic and restarts from an empty state", () => {
    expect(run(15, "crash")).toEqual(run(15, "crash"));
    const config: ClaimConfig = { scenario: "slow", settings: defaultClaimSettings };
    expect(claimModel.initial(config)).toMatchObject({ step: 0, size: 0, claim: { processed: 0, blobs: [], pending: [] } });
  });

  it("accounts for every payload as processed, rejected, crashed, expired, or still pending", () => {
    for (const scenario of ["mixed", "slow", "crash"] as const) {
      for (const state of run(30, scenario)) {
        const { inline, claim } = state;
        expect(inline.processed + inline.rejected + inline.crashes + inline.pending.length).toBe(state.step);
        expect(claim.processed + claim.expired + claim.crashes + claim.pending.length).toBe(state.step);
      }
    }
  });
});
