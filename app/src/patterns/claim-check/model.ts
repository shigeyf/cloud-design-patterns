import type { StepModel } from "../../simulation/useSimulation";

export type ClaimSettings = {
  limit: number;
  payload: number;
  retention: number;
};

export const defaultClaimSettings: Readonly<ClaimSettings> = { limit: 24, payload: 64, retention: 2 };

export type ClaimScenario = "mixed" | "slow" | "crash";
export type ClaimConfig = { scenario: ClaimScenario; settings: Readonly<ClaimSettings> };

/** Virtual size of the reference (claim check) carried by the message. */
export const claimSize = 1;
/** In the slow scenario the consumer reads each message this many steps after it was sent. */
export const slowConsumerLag = 3;
/** In the crash scenario the producer crashes after storing the payload on every third step. */
export const crashInterval = 3;

export type SendOutcome = "delivered" | "rejected" | "crashed";
export type Redemption = { sentAt: number; result: "processed" | "expired" };
export type Pending = { sentAt: number; size: number };
export type StoredBlob = { storedAt: number; orphan: boolean };

export type ClaimLane = {
  outcome: SendOutcome;
  redeemed: Redemption | null;
  swept: number;
  pending: readonly Pending[];
  blobs: readonly StoredBlob[];
  processed: number;
  rejected: number;
  expired: number;
  crashes: number;
  brokerTotal: number;
};

export type ClaimState = {
  step: number;
  size: number;
  inline: ClaimLane;
  claim: ClaimLane;
};

export function payloadSize(step: number, payload: number) {
  const divisors = [8, 4, 2, 1];
  return Math.max(1, Math.ceil(payload / divisors[(step - 1) % divisors.length]));
}

export const consumerLag = (scenario: ClaimScenario) => scenario === "slow" ? slowConsumerLag : 0;
export const producerCrashes = (scenario: ClaimScenario, step: number) => scenario === "crash" && step % crashInterval === 0;
export const heldInBroker = (lane: ClaimLane) => lane.pending.reduce((sum, message) => sum + message.size, 0);
export const orphanCount = (lane: ClaimLane) => lane.blobs.filter(blob => blob.orphan).length;

function emptyLane(): ClaimLane {
  return {
    outcome: "delivered", redeemed: null, swept: 0, pending: [], blobs: [],
    processed: 0, rejected: 0, expired: 0, crashes: 0, brokerTotal: 0,
  };
}

function advanceInline(lane: ClaimLane, step: number, size: number, config: ClaimConfig): ClaimLane {
  const { limit } = config.settings;
  const crashed = producerCrashes(config.scenario, step);
  const outcome: SendOutcome = crashed ? "crashed" : size > limit ? "rejected" : "delivered";
  const sent = outcome === "delivered" ? [...lane.pending, { sentAt: step, size }] : lane.pending;
  const due = sent.find(message => step - message.sentAt >= consumerLag(config.scenario));
  return {
    ...lane,
    outcome,
    redeemed: due ? { sentAt: due.sentAt, result: "processed" } : null,
    pending: sent.filter(message => message !== due),
    processed: lane.processed + (due ? 1 : 0),
    rejected: lane.rejected + (outcome === "rejected" ? 1 : 0),
    crashes: lane.crashes + (crashed ? 1 : 0),
    brokerTotal: lane.brokerTotal + (outcome === "delivered" ? size : 0),
  };
}

function advanceClaim(lane: ClaimLane, step: number, config: ClaimConfig): ClaimLane {
  const crashed = producerCrashes(config.scenario, step);
  // The retention policy removes anything older than the retention period, claimed or not.
  const kept = lane.blobs.filter(blob => step - blob.storedAt <= config.settings.retention);
  // The producer writes the payload first and sends the reference only if it survives that long.
  const stored = [...kept, { storedAt: step, orphan: crashed }];
  const sent = crashed ? lane.pending : [...lane.pending, { sentAt: step, size: claimSize }];
  const due = sent.find(message => step - message.sentAt >= consumerLag(config.scenario));
  const blob = due && stored.find(candidate => !candidate.orphan && candidate.storedAt === due.sentAt);
  const result = due && (blob ? "processed" : "expired");
  return {
    ...lane,
    outcome: crashed ? "crashed" : "delivered",
    redeemed: due && result ? { sentAt: due.sentAt, result } : null,
    swept: lane.blobs.length - kept.length,
    pending: sent.filter(message => message !== due),
    // The consumer deletes the blob once the message is processed.
    blobs: stored.filter(candidate => candidate !== blob),
    processed: lane.processed + (result === "processed" ? 1 : 0),
    expired: lane.expired + (result === "expired" ? 1 : 0),
    crashes: lane.crashes + (crashed ? 1 : 0),
    brokerTotal: lane.brokerTotal + (crashed ? 0 : claimSize),
  };
}

export const claimModel: StepModel<ClaimConfig, ClaimState> = {
  initial: () => ({ step: 0, size: 0, inline: emptyLane(), claim: emptyLane() }),
  advance(previous, config) {
    const step = previous.step + 1;
    const size = payloadSize(step, config.settings.payload);
    return {
      step, size,
      inline: advanceInline(previous.inline, step, size, config),
      claim: advanceClaim(previous.claim, step, config),
    };
  },
};
