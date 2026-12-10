import type { OffloadCopy } from "./copy";
import { gapService, summarize } from "./model";
import type { OffloadConfig, OffloadState, ServiceState } from "./model";

export type Tone = "good" | "bad" | "wait" | "muted";
export type Badge = { text: string; tone: Tone };

export function laneStatus(state: OffloadState, config: OffloadConfig, offloaded: boolean, text: OffloadCopy) {
  if (state.step === 0) return text.notStarted;
  const names = text.serviceNames;
  const lane = offloaded ? state.offloaded : state.without;
  if (config.scenario === "certificate") {
    const { updated, places } = summarize(lane, offloaded);
    return offloaded ? text.status.gatewayCertificate : text.status.certificateStep(names[state.step - 1], updated, places);
  }
  if (config.scenario === "auth-gap") {
    const name = names[state.requests[0].service];
    if (offloaded) return text.status.rejectedAtEdge(name);
    return state.requests[0].service === gapService ? text.status.leaked(name) : text.status.rejectedBySelf(name);
  }
  const invalid = state.requests.filter(request => request.kind !== "valid").length;
  return text.status.flood(state.step, state.requests.length, invalid, state.requests.length - invalid, offloaded);
}

export function serviceBadge(service: ServiceState, config: OffloadConfig, offloaded: boolean, text: OffloadCopy): Badge {
  if (config.scenario === "certificate") {
    if (offloaded) return { text: text.card.gatewayCertificate, tone: "muted" };
    return service.certificateUpdated ? { text: text.card.newCertificate, tone: "good" } : { text: text.card.oldCertificate, tone: "wait" };
  }
  if (config.scenario === "flood") {
    return { text: text.card.handled(service.received, service.invalidReceived), tone: service.invalidReceived > 0 ? "bad" : "good" };
  }
  if (service.accepted > 0) return { text: text.card.accepted, tone: "bad" };
  return service.invalidReceived > 0 ? { text: text.card.rejected, tone: "good" } : { text: text.card.none, tone: "muted" };
}

export function metricValues(config: OffloadConfig, state: OffloadState, offloaded: boolean): readonly { value: number; tone?: Tone }[] {
  const summary = summarize(offloaded ? state.offloaded : state.without, offloaded);
  if (config.scenario === "certificate") return [{ value: summary.places }, { value: summary.updated }, { value: summary.stale, tone: "wait" }];
  if (config.scenario === "flood") return [{ value: summary.reached }, { value: summary.invalidReached, tone: "bad" }, { value: summary.validServed }];
  return [{ value: summary.places }, { value: summary.reached }, { value: summary.leaked, tone: "bad" }];
}

export function observation(state: OffloadState, config: OffloadConfig, text: OffloadCopy) {
  const scenario = text.scenarios[config.scenario];
  if (state.step === 0) return scenario.start;
  if (state.step < state.total) return scenario.progress;
  const without = summarize(state.without, false);
  return scenario.done({
    services: config.services,
    leaked: without.leaked,
    invalidReached: without.invalidReached,
    edgeRejected: summarize(state.offloaded, true).edgeRejected,
  });
}
