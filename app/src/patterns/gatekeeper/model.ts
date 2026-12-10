import type { StepModel } from "../../simulation/useSimulation";

export type Scenario = "mixed" | "direct" | "novel";
export type Backend = "private" | "public";
export type GatekeeperSettings = { scenario: Scenario; backend: Backend };
export const defaultSettings: GatekeeperSettings = { scenario: "mixed", backend: "private" };
export const scenarios: readonly Scenario[] = ["mixed", "direct", "novel"];
export const backends: readonly Backend[] = ["private", "public"];

export type Kind = "valid" | "badToken" | "injection" | "malformed" | "novel";
/** `direct` means the caller found the backend's own address and skips the front door. */
export type Route = "gateway" | "direct";
export type Request = { kind: Kind; route: Route };

/** `exposed` is a malicious request that reached the backend. */
export type Outcome = "served" | "exposed" | "rejected" | "blocked";

const through = (kind: Kind): Request => ({ kind, route: "gateway" });
const direct = (kind: Kind): Request => ({ kind, route: "direct" });

export function timeline({ scenario }: GatekeeperSettings): readonly Request[] {
  switch (scenario) {
    case "mixed": return [through("valid"), through("badToken"), through("injection"), through("malformed"), through("valid")];
    case "direct": return [through("valid"), direct("injection"), direct("badToken"), through("valid")];
    case "novel": return [through("valid"), through("novel"), through("injection"), through("valid")];
  }
}

/** The gatekeeper's rules know the first three attack kinds but not `novel`. */
const detected: readonly Kind[] = ["badToken", "injection", "malformed"];

export function handle({ kind, route }: Request, withPattern: boolean, backend: Backend): Outcome {
  const malicious = kind !== "valid";
  if (!withPattern) return malicious ? "exposed" : "served";
  if (route === "direct") {
    if (backend === "private") return "blocked";
    return malicious ? "exposed" : "served";
  }
  if (detected.includes(kind)) return "rejected";
  return malicious ? "exposed" : "served";
}

export type Lane = {
  outcome: Outcome | null;
  reached: number;
  harmful: number;
  stopped: number;
};

export type GatekeeperState = {
  step: number;
  total: number;
  last: Request | null;
  without: Lane;
  with: Lane;
};

const initialLane = (): Lane => ({ outcome: null, reached: 0, harmful: 0, stopped: 0 });

function reduce(lane: Lane, outcome: Outcome): Lane {
  return {
    outcome,
    reached: lane.reached + (outcome === "served" || outcome === "exposed" ? 1 : 0),
    harmful: lane.harmful + (outcome === "exposed" ? 1 : 0),
    stopped: lane.stopped + (outcome === "rejected" || outcome === "blocked" ? 1 : 0),
  };
}

export const gatekeeperModel: StepModel<GatekeeperSettings, GatekeeperState> = {
  initial: settings => ({ step: 0, total: timeline(settings).length, last: null, without: initialLane(), with: initialLane() }),
  advance(previous, settings) {
    const request = timeline(settings)[previous.step];
    if (!request) return previous;
    return {
      ...previous,
      step: previous.step + 1,
      last: request,
      without: reduce(previous.without, handle(request, false, settings.backend)),
      with: reduce(previous.with, handle(request, true, settings.backend)),
    };
  },
  isComplete: state => state.step >= state.total,
};

export function replay(settings: GatekeeperSettings, step: number): readonly GatekeeperState[] {
  const states = [gatekeeperModel.initial(settings)];
  while (states.length <= step) states.push(gatekeeperModel.advance(states[states.length - 1], settings));
  return states;
}
