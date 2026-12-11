import type { StepModel } from "../../simulation/useSimulation";

export type OffloadScenario = "auth-gap" | "certificate" | "flood";
export type OffloadConfig = { scenario: OffloadScenario; services: number };
export type RequestKind = "valid" | "unauthenticated" | "overLimit";
export type TrafficRequest = { kind: RequestKind; service: number };
export type ServiceState = {
  received: number;
  invalidReceived: number;
  accepted: number;
  certificateUpdated: boolean;
};
export type Lane = {
  services: readonly ServiceState[];
  edgeRejected: number;
  edgeCertificateUpdated: boolean;
};
export type OffloadState = {
  step: number;
  total: number;
  requests: readonly TrafficRequest[];
  without: Lane;
  offloaded: Lane;
};

export const scenarios: readonly OffloadScenario[] = ["auth-gap", "certificate", "flood"];
export const serviceCounts = [3, 4, 5] as const;
export const defaultOffloadConfig: OffloadConfig = { scenario: "auth-gap", services: 3 };
// The service (by index) whose team forgot to implement the authentication check.
export const gapService = 2;
export const floodBursts = 3;
export const burst: readonly RequestKind[] = [
  "valid", "valid", "unauthenticated", "overLimit", "valid", "valid", "unauthenticated", "overLimit",
];

export const stepCount = ({ scenario, services }: OffloadConfig) => scenario === "flood" ? floodBursts : services;

export function requestsAt({ scenario, services }: OffloadConfig, step: number): readonly TrafficRequest[] {
  if (scenario === "auth-gap") return [{ kind: "unauthenticated", service: step - 1 }];
  if (scenario === "flood") return burst.map((kind, index) => ({ kind, service: ((step - 1) * burst.length + index) % services }));
  return [];
}

const emptyLane = (services: number): Lane => ({
  services: Array.from({ length: services }, () => ({ received: 0, invalidReceived: 0, accepted: 0, certificateUpdated: false })),
  edgeRejected: 0,
  edgeCertificateUpdated: false,
});

function deliver(lane: Lane, request: TrafficRequest, accepts: boolean): Lane {
  const invalid = request.kind !== "valid";
  return {
    ...lane,
    services: lane.services.map((service, index) => index !== request.service ? service : {
      ...service,
      received: service.received + 1,
      invalidReceived: service.invalidReceived + Number(invalid),
      accepted: service.accepted + Number(invalid && accepts),
    }),
  };
}

function advanceLane(lane: Lane, config: OffloadConfig, step: number, offloaded: boolean): Lane {
  let next = lane;
  for (const request of requestsAt(config, step)) {
    if (offloaded && request.kind !== "valid") next = { ...next, edgeRejected: next.edgeRejected + 1 };
    else next = deliver(next, request, !offloaded && config.scenario === "auth-gap" && request.service === gapService);
  }
  if (config.scenario !== "certificate") return next;
  if (offloaded) return { ...next, edgeCertificateUpdated: true };
  return { ...next, services: next.services.map((service, index) => index === step - 1 ? { ...service, certificateUpdated: true } : service) };
}

export const offloadModel: StepModel<OffloadConfig, OffloadState> = {
  initial: config => ({
    step: 0,
    total: stepCount(config),
    requests: [],
    without: emptyLane(config.services),
    offloaded: emptyLane(config.services),
  }),
  isComplete: state => state.step >= state.total,
  advance(previous, config) {
    if (previous.step >= previous.total) return previous;
    const step = previous.step + 1;
    return {
      step,
      total: previous.total,
      requests: requestsAt(config, step),
      without: advanceLane(previous.without, config, step, false),
      offloaded: advanceLane(previous.offloaded, config, step, true),
    };
  },
};

export function summarize(lane: Lane, offloaded: boolean) {
  const sum = (pick: (service: ServiceState) => number) => lane.services.reduce((total, service) => total + pick(service), 0);
  const reached = sum(service => service.received);
  const invalidReached = sum(service => service.invalidReceived);
  const places = offloaded ? 1 : lane.services.length;
  const updated = offloaded ? Number(lane.edgeCertificateUpdated) : lane.services.filter(service => service.certificateUpdated).length;
  return {
    reached,
    invalidReached,
    validServed: reached - invalidReached,
    leaked: sum(service => service.accepted),
    edgeRejected: lane.edgeRejected,
    places,
    updated,
    stale: places - updated,
  };
}
