import type { StepModel } from "../../simulation/useSimulation";

export type AmbassadorScenario = "healthy" | "transient" | "persistent";
export type AmbassadorConfig = { scenario: AmbassadorScenario; retryLimit: number };
export type Lane = "direct" | "ambassador";
export type Attempt = { number: number; status: 200 | 503; backoff: number };
export type Run = { attempts: readonly Attempt[]; outcome: "success" | "failure"; wait: number };
export type CallRecord = { call: number; direct: Run; ambassador: Run };
export type AmbassadorState = { step: number; calls: readonly CallRecord[] };
export type CallVerdict = "clean" | "recovered" | "exhausted";

export const defaultAmbassadorConfig: AmbassadorConfig = { scenario: "transient", retryLimit: 2 };
export const callCount = 4;
export const retryLimits = [1, 2, 3];
// Virtual time units: a round trip to the remote service costs more than the local hop.
export const remoteRoundTrip = 2;
export const localRoundTrip = 1;

// How many consecutive attempts the remote service rejects, per call. The same conditions apply to both lanes.
const remoteFaults: Record<AmbassadorScenario, readonly number[]> = {
  healthy: [0, 0, 0, 0],
  transient: [0, 1, 0, 2],
  persistent: [0, Infinity, Infinity, Infinity],
};

export function faultsFor(scenario: AmbassadorScenario, call: number) {
  return remoteFaults[scenario][call - 1];
}

function run(faults: number, maxAttempts: number, localHop: number): Run {
  const attempts: Attempt[] = [];
  for (let number = 1; number <= maxAttempts; number++) {
    const status = number <= faults ? 503 : 200;
    attempts.push({ number, status, backoff: number > 1 ? 2 ** (number - 2) : 0 });
    if (status === 200) break;
  }
  const wait = localHop + attempts.reduce((total, { backoff }) => total + backoff + remoteRoundTrip, 0);
  return { attempts, outcome: attempts.at(-1)?.status === 200 ? "success" : "failure", wait };
}

export const ambassadorModel: StepModel<AmbassadorConfig, AmbassadorState> = {
  initial: () => ({ step: 0, calls: [] }),
  isComplete: state => state.step >= callCount,
  advance(previous, { scenario, retryLimit }) {
    if (previous.step >= callCount) return previous;
    const call = previous.step + 1;
    const faults = faultsFor(scenario, call);
    return {
      step: call,
      calls: [...previous.calls, { call, direct: run(faults, 1, 0), ambassador: run(faults, retryLimit + 1, localRoundTrip) }],
    };
  },
};

export function totals(calls: readonly CallRecord[], lane: Lane) {
  const runs = calls.map(record => record[lane]);
  const attempts = runs.reduce((total, { attempts }) => total + attempts.length, 0);
  return {
    failedCalls: runs.filter(({ outcome }) => outcome === "failure").length,
    remoteAttempts: attempts,
    logRecords: lane === "ambassador" ? attempts : 0,
    wait: runs.reduce((total, { wait }) => total + wait, 0),
  };
}

export function verdict({ ambassador }: CallRecord): CallVerdict {
  if (ambassador.outcome === "failure") return "exhausted";
  return ambassador.attempts.length > 1 ? "recovered" : "clean";
}
