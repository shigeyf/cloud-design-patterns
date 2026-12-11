import type { StepModel } from "../../simulation/useSimulation";

export type BridgeScenario = "normal" | "malformed" | "outage" | "crash";
export type BridgeSettings = { messages: number; interval: number; outage: number };
export type BridgeConfig = { scenario: BridgeScenario; settings: Readonly<BridgeSettings> };

export const defaultBridgeSettings: Readonly<BridgeSettings> = { messages: 8, interval: 4, outage: 3 };

export const outageStart = 3;
export const crashStep = 4;
export const bridgeBatch = 2;

export type MessageStatus = "queued" | "delivered" | "deadLettered";
export type Message = {
  id: number;
  arrivedAt: number;
  status: MessageStatus;
  // Copies the destination has received. A queued message with copies > 0 was forwarded but not yet completed in the source.
  copies: number;
};

export type BridgeFlow = { arrived: number; read: number; forwarded: number; failed: number; deadLettered: number; duplicates: number };
export type DirectFlow = { arrived: number; rejected: number };

export type DirectLane = { rejected: number; pending: number; changed: number; flow: DirectFlow };
export type BridgeLane = {
  messages: readonly Message[];
  delivered: number;
  deadLettered: number;
  duplicates: number;
  pending: number;
  totalDelay: number;
  changed: number;
  flow: BridgeFlow;
};

export type BridgeState = { step: number; finished: boolean; direct: DirectLane; bridge: BridgeLane };

export function destinationDown(step: number, { scenario, settings }: BridgeConfig) {
  return scenario === "outage" && step >= outageStart && step < outageStart + settings.outage;
}

export function bridgeDown(step: number, { scenario, settings }: BridgeConfig) {
  return scenario === "crash" && step > crashStep && step <= crashStep + settings.outage;
}

export function isMalformed(id: number, { scenario, settings }: BridgeConfig) {
  return scenario === "malformed" && id % settings.interval === 0;
}

const emptyBridgeFlow = (): BridgeFlow => ({ arrived: 0, read: 0, forwarded: 0, failed: 0, deadLettered: 0, duplicates: 0 });

function advanceDirect(lane: DirectLane, step: number, { settings }: BridgeConfig): DirectLane {
  const arrived = step <= settings.messages ? 1 : 0;
  return {
    rejected: lane.rejected + lane.pending,
    pending: arrived,
    changed: lane.changed,
    flow: { arrived, rejected: lane.pending },
  };
}

function advanceBridge(lane: BridgeLane, step: number, config: BridgeConfig): BridgeLane {
  const flow = emptyBridgeFlow();
  let { delivered, deadLettered, duplicates, totalDelay } = lane;
  const stopped = bridgeDown(step, config);
  const down = destinationDown(step, config);
  let batch = 0;

  const messages = lane.messages.map((message): Message => {
    if (message.status !== "queued" || message.arrivedAt >= step || stopped || batch >= bridgeBatch) return message;
    batch++;
    flow.read++;
    if (isMalformed(message.id, config)) {
      flow.deadLettered++;
      deadLettered++;
      return { ...message, status: "deadLettered" };
    }
    if (down) {
      flow.failed++;
      return message;
    }
    flow.forwarded++;
    if (message.copies === 0) {
      delivered++;
      totalDelay += step - message.arrivedAt;
    } else {
      duplicates++;
      flow.duplicates++;
    }
    const copies = message.copies + 1;
    // The bridge crashes after forwarding but before completing the source message.
    return config.scenario === "crash" && step === crashStep ? { ...message, copies } : { ...message, copies, status: "delivered" };
  });

  if (step <= config.settings.messages) {
    flow.arrived++;
    messages.push({ id: step, arrivedAt: step, status: "queued", copies: 0 });
  }

  return {
    messages, delivered, deadLettered, duplicates, totalDelay, flow,
    pending: messages.filter(message => message.status === "queued").length,
    changed: lane.changed,
  };
}

export const messagingBridgeModel: StepModel<BridgeConfig, BridgeState> = {
  initial: () => ({
    step: 0,
    finished: false,
    direct: { rejected: 0, pending: 0, changed: 1, flow: { arrived: 0, rejected: 0 } },
    bridge: { messages: [], delivered: 0, deadLettered: 0, duplicates: 0, pending: 0, totalDelay: 0, changed: 0, flow: emptyBridgeFlow() },
  }),
  advance(previous, config) {
    const step = previous.step + 1;
    const direct = advanceDirect(previous.direct, step, config);
    const bridge = advanceBridge(previous.bridge, step, config);
    return { step, direct, bridge, finished: step >= config.settings.messages && direct.pending === 0 && bridge.pending === 0 };
  },
  isComplete: state => state.finished,
};
