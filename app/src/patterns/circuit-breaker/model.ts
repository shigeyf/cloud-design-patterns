import type { StepModel } from "../../simulation/useSimulation";

export type BreakerSettings = { threshold: number; cooldown: number; outage: number };
export const defaultBreakerSettings: Readonly<BreakerSettings> = { threshold: 2, cooldown: 2, outage: 5 };
export const outageStart = 4;

type Circuit =
  | { phase: "closed"; failures: number }
  | { phase: "open"; remaining: number }
  | { phase: "half-open" };
type Outcome = "success" | "failure" | "blocked";

export type Calls = {
  last: Outcome | null;
  forwarded: number;
  failed: number;
  blocked: number;
};

type BreakerState = {
  step: number;
  backendDown: boolean;
  direct: Calls;
  protected: Calls;
  attemptedPhase: Circuit["phase"] | null;
  nextCircuit: Circuit;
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

export const breakerModel: StepModel<Readonly<BreakerSettings>, BreakerState> = {
  initial: () => ({
    step: 0, backendDown: false, direct: emptyCalls(), protected: emptyCalls(), attemptedPhase: null,
    nextCircuit: { phase: "closed", failures: 0 },
  }),
  advance(previous, settings) {
    const step = previous.step + 1;
    const backendDown = step >= outageStart && step < outageStart + settings.outage;
    const outcome = backendDown ? "failure" : "success";
    const circuit = previous.nextCircuit;
    return {
      step, backendDown,
      direct: record(previous.direct, outcome),
      protected: record(previous.protected, circuit.phase === "open" ? "blocked" : outcome),
      attemptedPhase: circuit.phase,
      nextCircuit: transition(circuit, backendDown, settings),
    };
  },
};
