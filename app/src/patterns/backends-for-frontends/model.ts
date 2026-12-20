import type { StepModel } from "../../simulation/useSimulation";

export type BffScenario = "needs" | "slow-network" | "web-change";
export type BffConfig = { scenario: BffScenario };
export type ClientId = "web" | "mobile";
export type StepKind = "request" | "change" | "release";
export type StepEvent = { kind: StepKind; client: ClientId; need: number };
export type Response = { sent: number; used: number; failed: boolean };
export type ClientState = {
  last: Response | null;
  sent: number;
  used: number;
  failed: number;
  seconds: number;
};
export type Lane = {
  web: ClientState;
  mobile: ClientState;
  // Version of the reviews contract each client-facing backend currently returns.
  contract: Record<ClientId, number>;
  coordinated: number;
};
export type BffState = {
  step: number;
  total: number;
  event: StepEvent | null;
  shared: Lane;
  bff: Lane;
};

export const scenarios: readonly BffScenario[] = ["needs", "slow-network", "web-change"];
export const defaultBffConfig: BffConfig = { scenario: "needs" };
// Virtual payload units: the general-purpose backend returns the page web needs to every client.
export const fullPayload = 12;
export const slowLinkUnitsPerSecond = 2;
// The mobile app was built against reviews contract v1 and has not been updated.
export const mobileContract = 1;

const steps: Record<BffScenario, readonly StepEvent[]> = {
  needs: [
    { kind: "request", client: "web", need: 12 },
    { kind: "request", client: "mobile", need: 2 },
  ],
  "slow-network": [
    { kind: "request", client: "mobile", need: 2 },
    { kind: "request", client: "mobile", need: 4 },
    { kind: "request", client: "mobile", need: 2 },
  ],
  "web-change": [
    { kind: "change", client: "web", need: 0 },
    { kind: "release", client: "web", need: 0 },
    { kind: "request", client: "web", need: 12 },
    { kind: "request", client: "mobile", need: 2 },
  ],
};

export const stepCount = ({ scenario }: BffConfig) => steps[scenario].length;
export const eventAt = ({ scenario }: BffConfig, step: number): StepEvent => steps[scenario][step - 1];

const emptyClient = (): ClientState => ({ last: null, sent: 0, used: 0, failed: 0, seconds: 0 });
const emptyLane = (): Lane => ({ web: emptyClient(), mobile: emptyClient(), contract: { web: 1, mobile: 1 }, coordinated: 0 });

function advanceLane(lane: Lane, event: StepEvent, shared: boolean): Lane {
  if (event.kind === "change") {
    // A shared backend serves both clients, so both teams must agree on the change.
    return { ...lane, coordinated: shared ? 2 : 1 };
  }
  if (event.kind === "release") {
    return { ...lane, contract: { web: 2, mobile: shared ? 2 : lane.contract.mobile } };
  }
  const previous = lane[event.client];
  const failed = event.client === "mobile" && lane.contract.mobile !== mobileContract;
  const sent = failed ? 0 : shared ? fullPayload : event.need;
  const used = failed ? 0 : event.need;
  const next: ClientState = {
    last: { sent, used, failed },
    sent: previous.sent + sent,
    used: previous.used + used,
    failed: previous.failed + Number(failed),
    seconds: previous.seconds + sent / slowLinkUnitsPerSecond,
  };
  return { ...lane, [event.client]: next };
}

export const bffModel: StepModel<BffConfig, BffState> = {
  initial: config => ({ step: 0, total: stepCount(config), event: null, shared: emptyLane(), bff: emptyLane() }),
  isComplete: state => state.step >= state.total,
  advance(previous, config) {
    if (previous.step >= previous.total) return previous;
    const step = previous.step + 1;
    const event = eventAt(config, step);
    return {
      step,
      total: previous.total,
      event,
      shared: advanceLane(previous.shared, event, true),
      bff: advanceLane(previous.bff, event, false),
    };
  },
};

export function summarize(lane: Lane) {
  const delivered = lane.web.sent + lane.mobile.sent;
  return {
    web: lane.web.sent,
    mobile: lane.mobile.sent,
    unused: delivered - lane.web.used - lane.mobile.used,
    mobileUnused: lane.mobile.sent - lane.mobile.used,
    mobileSeconds: lane.mobile.seconds,
    mobileFailed: lane.mobile.failed,
    coordinated: lane.coordinated,
    changedContracts: Number(lane.contract.web !== 1) + Number(lane.contract.mobile !== 1),
  };
}
