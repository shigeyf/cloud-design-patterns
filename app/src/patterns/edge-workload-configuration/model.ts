import type { StepModel } from "../../simulation/useSimulation";

export type Scenario = "update" | "reboot";
export type EdgeSettings = { scenario: Scenario; outage: number };
export const defaultSettings: EdgeSettings = { scenario: "update", outage: 3 };
export const scenarios: readonly Scenario[] = ["update", "reboot"];
export const outages = [2, 3, 4] as const;

export type EdgeEvent = "online" | "down" | "publish" | "reboot" | "work" | "up" | "sync";

/** One event per step; `online`, `work` and `sync` are the steps where the workload should do its job. */
export function timeline({ scenario, outage }: EdgeSettings): readonly EdgeEvent[] {
  return [
    "online", "down", scenario === "update" ? "publish" : "reboot",
    ...Array.from({ length: outage - 1 }, (): EdgeEvent => "work"),
    "up", "sync",
  ];
}

export type Lane = {
  link: boolean;
  /** Version the cloud wants the device to run. */
  cloud: number;
  /** Version the workload is using, or null when it has none. */
  applied: number | null;
  /** Version the device last reported to the cloud. */
  reported: number | null;
  running: boolean;
  /** Whether a copy of the configuration is persisted on the device. */
  localCopy: boolean;
  done: number;
  missed: number;
  restarts: number;
};

export type EdgeState = {
  step: number;
  total: number;
  last: EdgeEvent | null;
  without: Lane;
  with: Lane;
};

const initialLane = (): Lane => ({
  link: true, cloud: 1, applied: null, reported: null, running: false, localCopy: false, done: 0, missed: 0, restarts: 0,
});

function reduce(lane: Lane, event: EdgeEvent, withPattern: boolean): Lane {
  switch (event) {
    case "online":
      return { ...lane, applied: lane.cloud, running: true, localCopy: withPattern, reported: withPattern ? lane.cloud : null, done: lane.done + 1 };
    case "down":
      return { ...lane, link: false, running: withPattern };
    case "publish":
      return { ...lane, cloud: 2 };
    case "reboot":
      return { ...lane, restarts: lane.restarts + 1, applied: withPattern ? lane.applied : null, running: withPattern };
    case "work":
      return lane.running ? { ...lane, done: lane.done + 1 } : { ...lane, missed: lane.missed + 1 };
    case "up":
      return { ...lane, link: true, running: true, applied: withPattern ? lane.applied : lane.cloud };
    case "sync":
      return { ...lane, applied: lane.cloud, reported: withPattern ? lane.cloud : null, done: lane.done + 1 };
  }
}

export const edgeModel: StepModel<EdgeSettings, EdgeState> = {
  initial: settings => ({ step: 0, total: timeline(settings).length, last: null, without: initialLane(), with: initialLane() }),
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

export function replay(settings: EdgeSettings, step: number): readonly EdgeState[] {
  const states = [edgeModel.initial(settings)];
  while (states.length <= step) states.push(edgeModel.advance(states[states.length - 1], settings));
  return states;
}
