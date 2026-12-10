import type { StepModel } from "../../simulation/useSimulation";

export type Scenario = "change" | "bad";
export type ConfigSettings = { scenario: Scenario; instances: number };
export const defaultSettings: ConfigSettings = { scenario: "change", instances: 3 };
export const scenarios: readonly Scenario[] = ["change", "bad"];
export const instanceCounts = [2, 3, 4] as const;

export const baseline = 30;
export const newValue = 45;
export const badValue = 0;

export type ConfigEvent =
  | { kind: "edit"; value: number }
  | { kind: "apply"; index: number }
  | { kind: "fix"; value: number };

export function timeline({ scenario, instances }: ConfigSettings): readonly ConfigEvent[] {
  if (scenario === "change") {
    return [{ kind: "edit", value: newValue }, ...Array.from({ length: instances }, (_, index): ConfigEvent => ({ kind: "apply", index }))];
  }
  return [{ kind: "edit", value: badValue }, { kind: "apply", index: 0 }, { kind: "fix", value: baseline }, { kind: "apply", index: 0 }];
}

export type Lane = {
  /** The value published to instances next: a package build or a store version. */
  target: number;
  revisions: number;
  restarts: number;
  instances: readonly number[];
  touched: number | null;
};

export type ConfigState = {
  step: number;
  total: number;
  last: ConfigEvent | null;
  without: Lane;
  with: Lane;
};

const initialLane = (instances: number): Lane => ({
  target: baseline, revisions: 0, restarts: 0, instances: Array.from({ length: instances }, () => baseline), touched: null,
});

function applyEvent(lane: Lane, event: ConfigEvent, restarts: boolean): Lane {
  if (event.kind === "apply") {
    return {
      ...lane,
      restarts: lane.restarts + Number(restarts),
      instances: lane.instances.map((value, index) => index === event.index ? lane.target : value),
      touched: event.index,
    };
  }
  return { ...lane, target: event.value, revisions: lane.revisions + 1, touched: null };
}

export const configModel: StepModel<ConfigSettings, ConfigState> = {
  initial: settings => ({
    step: 0, total: timeline(settings).length, last: null,
    without: initialLane(settings.instances), with: initialLane(settings.instances),
  }),
  advance(previous, settings) {
    const event = timeline(settings)[previous.step];
    if (!event) return previous;
    return {
      ...previous,
      step: previous.step + 1,
      last: event,
      without: applyEvent(previous.without, event, true),
      with: applyEvent(previous.with, event, false),
    };
  },
  isComplete: state => state.step >= state.total,
};

export function replay(settings: ConfigSettings, step: number): readonly ConfigState[] {
  const states = [configModel.initial(settings)];
  while (states.length <= step) states.push(configModel.advance(states[states.length - 1], settings));
  return states;
}
