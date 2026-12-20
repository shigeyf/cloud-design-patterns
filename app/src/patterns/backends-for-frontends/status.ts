import type { BffCopy } from "./copy";
import { summarize } from "./model";
import type { BffConfig, BffState, Lane } from "./model";

export type Tone = "good" | "bad" | "wait";

export function laneStatus(state: BffState, text: BffCopy, shared: boolean) {
  const { event } = state;
  if (!event) return text.notStarted;
  const lane = shared ? state.shared : state.bff;
  if (event.kind === "change") return text.status.change(shared);
  if (event.kind === "release") return text.status.release(shared);
  const response = lane[event.client].last;
  if (!response || response.failed) return text.status.failed;
  return text.status.delivered(event.client, response.sent, response.used);
}

export function metricValues(config: BffConfig, lane: Lane): readonly number[] {
  const summary = summarize(lane);
  if (config.scenario === "needs") return [summary.web, summary.mobile, summary.mobileUnused];
  if (config.scenario === "slow-network") return [summary.mobile, summary.mobileSeconds, summary.mobileUnused];
  return [summary.coordinated, summary.changedContracts, summary.mobileFailed];
}

// Dots that travel between the layers for the current step.
export function stepTone(state: BffState, lane: Lane): Tone | null {
  const { event } = state;
  if (!event) return null;
  if (event.kind !== "request") return "wait";
  return lane[event.client].last?.failed ? "bad" : "good";
}

export function observation(state: BffState, config: BffConfig, text: BffCopy) {
  const scenario = text.scenarios[config.scenario];
  if (state.step === 0) return scenario.start;
  if (state.step < state.total) return scenario.progress;
  const shared = summarize(state.shared);
  const bff = summarize(state.bff);
  return scenario.done({
    sharedMobile: shared.mobile,
    sharedMobileUnused: shared.mobileUnused,
    bffMobile: bff.mobile,
    sharedSeconds: shared.mobileSeconds,
    bffSeconds: bff.mobileSeconds,
    sharedFailed: shared.mobileFailed,
  });
}
