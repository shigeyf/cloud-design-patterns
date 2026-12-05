import type { StepModel } from "../../simulation/useSimulation";

export type BreakerSettings = { threshold: number; cooldown: number; outage: number };
type BreakerConfig = Readonly<BreakerSettings> & { retry?: boolean };
export const defaultBreakerSettings: BreakerConfig = { threshold: 2, cooldown: 2, outage: 5 };
export const outageStart = 4;

export type Circuit =
  | { phase: "closed"; failures: number }
  | { phase: "open"; remaining: number }
  | { phase: "half-open" };

export function cooldownRemaining(nextCircuit: Circuit) {
  if (nextCircuit.phase === "open") return nextCircuit.remaining;
  return nextCircuit.phase === "half-open" ? 0 : null;
}

export type Outcome = "success" | "failure" | "blocked";
export type Phase = Circuit["phase"];

export function circuitDuringPlayback(start: Circuit, next: Circuit, completed: readonly Outcome[]): Circuit {
  if (completed.length === 0) return start;
  if (start.phase === "open") return next.phase === "half-open" ? { phase: "open", remaining: 0 } : next;
  if (start.phase === "half-open" || completed[0] === "success") return next;
  return { phase: "closed", failures: start.failures + completed.filter(outcome => outcome === "failure").length };
}

export type Calls = {
  last: Outcome | null;
  forwarded: number;
  failed: number;
  blocked: number;
};

export type BreakerState = {
  step: number;
  backendDown: boolean;
  direct: Calls;
  protected: Calls;
  attemptedPhase: Phase | null;
  nextCircuit: Circuit;
  blockedAfterRecovery: number;
  attempts: { direct: readonly Outcome[]; protected: readonly Outcome[] };
};

function emptyCalls(): Calls {
  return { last: null, forwarded: 0, failed: 0, blocked: 0 };
}

function record(calls: Calls, outcome: Outcome): Calls {
  return {
    last: outcome,
    forwarded: calls.forwarded + (outcome === "blocked" ? 0 : 1),
    failed: calls.failed + (outcome === "failure" ? 1 : 0),
    blocked: calls.blocked + (outcome === "blocked" ? 1 : 0),
  };
}

function transition(circuit: Circuit, backendDown: boolean, settings: BreakerSettings): Circuit {
  if (circuit.phase === "open") {
    return circuit.remaining > 1 ? { phase: "open", remaining: circuit.remaining - 1 } : { phase: "half-open" };
  }
  if (!backendDown) return { phase: "closed", failures: 0 };
  if (circuit.phase === "half-open" || circuit.failures + 1 >= settings.threshold) {
    return { phase: "open", remaining: settings.cooldown };
  }
  return { phase: "closed", failures: circuit.failures + 1 };
}

export const breakerModel: StepModel<BreakerConfig, BreakerState> = {
  initial: () => ({
    step: 0, backendDown: false, direct: emptyCalls(), protected: emptyCalls(), attemptedPhase: null,
    nextCircuit: { phase: "closed", failures: 0 },
    blockedAfterRecovery: 0,
    attempts: { direct: [], protected: [] },
  }),
  advance(previous, settings) {
    const step = previous.step + 1;
    const backendDown = step >= outageStart && step < outageStart + settings.outage;
    const outcome: Outcome = backendDown ? "failure" : "success";
    const circuit = previous.nextCircuit;
    const firstProtected = circuit.phase === "open" ? "blocked" : outcome;
    const directAttempts: Outcome[] = [outcome];
    const protectedAttempts: Outcome[] = [firstProtected];
    let nextCircuit = transition(circuit, backendDown, settings);
    if (settings.retry && outcome === "failure") {
      directAttempts.push(outcome);
      if (firstProtected === "failure") {
        // A retry is immediate in this scenario, so it cannot consume a cooldown step.
        if (nextCircuit.phase === "open") protectedAttempts.push("blocked");
        else {
          protectedAttempts.push(outcome);
          nextCircuit = transition(nextCircuit, backendDown, settings);
        }
      }
    }
    return {
      step, backendDown,
      direct: directAttempts.reduce(record, previous.direct),
      protected: protectedAttempts.reduce(record, previous.protected),
      attemptedPhase: circuit.phase,
      nextCircuit,
      blockedAfterRecovery: previous.blockedAfterRecovery + Number(firstProtected === "blocked" && !backendDown),
      attempts: { direct: directAttempts, protected: protectedAttempts },
    };
  },
};
