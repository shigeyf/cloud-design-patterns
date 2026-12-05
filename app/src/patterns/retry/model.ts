import type { StepModel } from "../../simulation/useSimulation";

export type RetryScenario = "normal" | "transient" | "throttled" | "persistent" | "bad-request";
export type RetryConfig = { scenario: RetryScenario; retryLimit: number };
export type RetryAttempt = { time: number } & (
  | { outcome: "success"; status: 200 }
  | { outcome: "failure"; status: 400 | 503 }
  | { outcome: "failure"; status: 429; retryAfter: number }
);
export type RetryState = {
  step: number;
  time: number;
  attempts: readonly RetryAttempt[];
  nextAttemptAt: number | null;
  callerResponse: RetryAttempt | null;
};

export const defaultRetryConfig: RetryConfig = { scenario: "transient", retryLimit: 3 };
export const transientRecoveryTime = 3;

function backendAttempt(scenario: RetryScenario, time: number): RetryAttempt {
  if (scenario === "bad-request") return { time, outcome: "failure", status: 400 };
  if (scenario === "normal" || (scenario !== "persistent" && time >= transientRecoveryTime)) {
    return { time, outcome: "success", status: 200 };
  }
  if (scenario === "throttled") {
    return { time, outcome: "failure", status: 429, retryAfter: transientRecoveryTime - time };
  }
  return { time, outcome: "failure", status: 503 };
}

export const retryModel: StepModel<RetryConfig, RetryState> = {
  initial: () => ({ step: 0, time: 0, attempts: [], nextAttemptAt: 0, callerResponse: null }),
  isComplete: state => state.callerResponse !== null,
  advance(previous, { scenario, retryLimit }) {
    const time = previous.nextAttemptAt;
    if (time === null) return previous;

    const step = previous.step + 1;
    const attempt = backendAttempt(scenario, time);
    const retryable = attempt.status === 503 || attempt.status === 429;
    const backoff = 2 ** (step - 1);
    const nextAttemptAt = retryable && step <= retryLimit
      ? time + Math.max(backoff, attempt.status === 429 ? attempt.retryAfter : 0)
      : null;
    return {
      step,
      time,
      attempts: [...previous.attempts, attempt],
      nextAttemptAt,
      callerResponse: nextAttemptAt === null ? attempt : null,
    };
  },
};

export function tickRetryClock(state: RetryState, config: RetryConfig): RetryState {
  if (state.step === 0 || state.nextAttemptAt === null) return state;
  const time = state.time + 1;
  return time < state.nextAttemptAt ? { ...state, time } : retryModel.advance(state, config);
}
