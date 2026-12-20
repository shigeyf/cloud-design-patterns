import type { StepModel } from "../../simulation/useSimulation";

export type Scenario = "sso" | "offboard";
export type FederatedSettings = { scenario: Scenario; apps: number };
export const defaultSettings: FederatedSettings = { scenario: "sso", apps: 3 };
export const scenarios: readonly Scenario[] = ["sso", "offboard"];
export const appCounts = [2, 3] as const;

export type FederatedEvent =
  | { kind: "open" | "return"; app: number }
  | { kind: "leave" | "expire" };

/** `open` is a user's first visit to an app, `return` is the departed user coming back, and `expire` lets tokens run out. */
export function timeline({ scenario, apps }: FederatedSettings): readonly FederatedEvent[] {
  const opens = Array.from({ length: apps }, (_, app): FederatedEvent => ({ kind: "open", app }));
  if (scenario === "sso") return opens;
  return [...opens, { kind: "leave" }, { kind: "return", app: 0 }, { kind: "expire" }, { kind: "return", app: apps - 1 }];
}

export type Outcome = "prompt" | "silent" | "allowed" | "denied" | "disabled" | "idle";
/** A local session without the pattern, a token with it. */
export type Session = "none" | "active" | "ended";

export type Lane = {
  outcome: Outcome | null;
  signIns: number;
  /** Without the pattern: whether the user's account is enabled in each app. */
  accounts: readonly boolean[];
  sessions: readonly Session[];
  /** With the pattern: whether the identity provider has the user enabled, and a single sign-on session. */
  userEnabled: boolean;
  sso: boolean;
  disabled: number | null;
  needed: number | null;
  /** Apps the departed user could still use. */
  reach: number | null;
};

export type FederatedState = {
  step: number;
  total: number;
  last: FederatedEvent | null;
  without: Lane;
  with: Lane;
};

const initialLane = (apps: number): Lane => ({
  outcome: null, signIns: 0, accounts: Array.from({ length: apps }, () => true), sessions: Array.from({ length: apps }, (): Session => "none"),
  userEnabled: true, sso: false, disabled: null, needed: null, reach: null,
});

const replace = <T,>(values: readonly T[], index: number, value: T): T[] => values.map((current, i) => i === index ? value : current);
const count = <T,>(values: readonly T[], match: T) => values.filter(value => value === match).length;

/** The last app is the one the administrator forgets, so the account in it stays enabled. */
function reduce(lane: Lane, event: FederatedEvent, withPattern: boolean): Lane {
  const apps = lane.sessions.length;
  switch (event.kind) {
    case "open": {
      const sessions = replace(lane.sessions, event.app, "active");
      if (!withPattern) return { ...lane, outcome: "prompt", signIns: lane.signIns + 1, sessions };
      return { ...lane, outcome: lane.sso ? "silent" : "prompt", signIns: lane.signIns + (lane.sso ? 0 : 1), sso: true, sessions };
    }
    case "leave": {
      if (withPattern) {
        return { ...lane, outcome: "disabled", userEnabled: false, sso: false, disabled: 1, needed: 1, reach: count(lane.sessions, "active") };
      }
      const accounts = lane.accounts.map((enabled, app) => app < apps - 1 ? false : enabled);
      const sessions = lane.sessions.map((session, app) => accounts[app] ? session : session === "none" ? session : "ended");
      return { ...lane, outcome: "disabled", accounts, sessions, disabled: apps - 1, needed: apps, reach: count(accounts, true) };
    }
    case "return": {
      const allowed = withPattern ? lane.sessions[event.app] === "active" : lane.accounts[event.app];
      return { ...lane, outcome: allowed ? "allowed" : "denied" };
    }
    case "expire": {
      if (!withPattern) return { ...lane, outcome: "idle" };
      const sessions = lane.sessions.map((session): Session => session === "active" ? "ended" : session);
      return { ...lane, outcome: "idle", sessions, reach: 0 };
    }
  }
}

export const federatedModel: StepModel<FederatedSettings, FederatedState> = {
  initial: settings => ({ step: 0, total: timeline(settings).length, last: null, without: initialLane(settings.apps), with: initialLane(settings.apps) }),
  advance(previous, settings) {
    const event = timeline(settings)[previous.step];
    if (!event) return previous;
    return {
      ...previous,
      step: previous.step + 1,
      last: event,
      without: reduce(previous.without, event, false),
      with: reduce(previous.with, event, true),
    };
  },
  isComplete: state => state.step >= state.total,
};

export function replay(settings: FederatedSettings, step: number): readonly FederatedState[] {
  const states = [federatedModel.initial(settings)];
  while (states.length <= step) states.push(federatedModel.advance(states[states.length - 1], settings));
  return states;
}
