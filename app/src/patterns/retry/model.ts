import type { StepModel } from "../../simulation/useSimulation";

export type RetryScenario = "normal" | "transient" | "persistent";
export type RetryConfig = { scenario: RetryScenario; retryLimit: number };
export type RetryAttempt = { time: number; outcome: "success" | "failure" };
export type RetryState = {
  step: number;
  time: number;
  attempts: readonly RetryAttempt[];
  nextAttemptAt: number | null;
  callerResponse: RetryAttempt | null;
};

export const defaultRetryConfig: RetryConfig = { scenario: "transient", retryLimit: 3 };
export const transientRecoveryTime = 3;

export const retryModel: StepModel<RetryConfig, RetryState> = {
  initial: () => ({ step: 0, time: 0, attempts: [], nextAttemptAt: 0, callerResponse: null }),
  isComplete: state => state.callerResponse !== null,
  advance(previous, { scenario, retryLimit }) {
    const time = previous.nextAttemptAt;
    if (time === null) return previous;

    const step = previous.step + 1;
    const healthy = scenario === "normal" || (scenario === "transient" && time >= transientRecoveryTime);
    const attempt: RetryAttempt = { time, outcome: healthy ? "success" : "failure" };
    const nextAttemptAt = !healthy && step <= retryLimit ? time + 2 ** (step - 1) : null;
    return {
      step,
      time,
      attempts: [...previous.attempts, attempt],
      nextAttemptAt,
      callerResponse: nextAttemptAt === null ? attempt : null,
    };
  },
};
