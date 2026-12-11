import type { StepModel } from "../../simulation/useSimulation";

export type Scenario = "normal" | "expired" | "overreach";
export type ValetSettings = { scenario: Scenario; size: number };
export const defaultSettings: ValetSettings = { scenario: "normal", size: 10 };
export const scenarios: readonly Scenario[] = ["normal", "expired", "overreach"];
/** Virtual file sizes in MB. */
export const sizes = [1, 10, 100] as const;

/**
 * `ask` and `grant` are the client asking to upload and the app authorizing it, `wait` is time passing,
 * `retry` is renewing the key and uploading again, and `other`/`read` are the client reaching beyond what it was given.
 */
export type ValetEvent = "ask" | "grant" | "wait" | "send" | "retry" | "other" | "read";

export function timeline({ scenario }: ValetSettings): readonly ValetEvent[] {
  switch (scenario) {
    case "normal": return ["ask", "grant", "send"];
    case "expired": return ["ask", "grant", "wait", "send", "retry"];
    case "overreach": return ["ask", "grant", "send", "other", "read"];
  }
}

export type Outcome = "ok" | "denied" | "idle";
export type Key = "none" | "valid" | "expired";

export type Lane = {
  outcome: Outcome | null;
  /** The key in the client's hands; always `none` when the app relays the data. */
  key: Key;
  /** MB of file data that passed through the app. */
  appData: number;
  uploaded: number;
  denied: number;
};

export type ValetState = {
  step: number;
  total: number;
  last: ValetEvent | null;
  without: Lane;
  with: Lane;
};

const initialLane = (): Lane => ({ outcome: null, key: "none", appData: 0, uploaded: 0, denied: 0 });

const upload = (lane: Lane, size: number, withPattern: boolean): Lane =>
  ({ ...lane, outcome: "ok", appData: lane.appData + (withPattern ? 0 : size), uploaded: lane.uploaded + 1 });
const deny = (lane: Lane): Lane => ({ ...lane, outcome: "denied", denied: lane.denied + 1 });

function reduce(lane: Lane, event: ValetEvent, withPattern: boolean, size: number): Lane {
  switch (event) {
    case "ask": return { ...lane, outcome: "ok" };
    case "grant": return { ...lane, outcome: "ok", key: withPattern ? "valid" : "none" };
    case "wait": return { ...lane, outcome: "idle", key: lane.key === "valid" ? "expired" : lane.key };
    case "send": return withPattern && lane.key === "expired" ? deny(lane) : upload(lane, size, withPattern);
    case "retry": return withPattern ? upload({ ...lane, key: "valid" }, size, true) : { ...lane, outcome: "idle" };
    case "other":
    case "read": return deny(lane);
  }
}

export const valetModel: StepModel<ValetSettings, ValetState> = {
  initial: settings => ({ step: 0, total: timeline(settings).length, last: null, without: initialLane(), with: initialLane() }),
  advance(previous, settings) {
    const event = timeline(settings)[previous.step];
    if (!event) return previous;
    return {
      ...previous,
      step: previous.step + 1,
      last: event,
      without: reduce(previous.without, event, false, settings.size),
      with: reduce(previous.with, event, true, settings.size),
    };
  },
  isComplete: state => state.step >= state.total,
};

export function replay(settings: ValetSettings, step: number): readonly ValetState[] {
  const states = [valetModel.initial(settings)];
  while (states.length <= step) states.push(valetModel.advance(states[states.length - 1], settings));
  return states;
}
