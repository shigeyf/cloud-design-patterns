import type { StepModel } from "../../simulation/useSimulation";

export type Scenario = "mixed" | "clean" | "late";
export type QuarantineSettings = { scenario: Scenario };
export const defaultSettings: QuarantineSettings = { scenario: "mixed" };
export const scenarios: readonly Scenario[] = ["mixed", "clean", "late"];

/** `known` is whether the scanner can detect the infection when the artifact is first scanned. */
export type Artifact = { infected: boolean; known: boolean };

const safe: Artifact = { infected: false, known: false };

export function artifacts({ scenario }: QuarantineSettings): readonly Artifact[] {
  switch (scenario) {
    case "mixed": return [safe, { infected: true, known: true }, safe];
    case "clean": return [safe, safe, safe];
    case "late": return [safe, { infected: true, known: false }, safe];
  }
}

/** `update` is a new detection definition that makes the stored artifacts be scanned again. */
export type QuarantineEvent = { kind: "arrive" | "scan"; item: number } | { kind: "update" };

export function timeline(settings: QuarantineSettings): readonly QuarantineEvent[] {
  const items = artifacts(settings).map((_, item) => item);
  return [
    ...items.map((item): QuarantineEvent => ({ kind: "arrive", item })),
    ...items.map((item): QuarantineEvent => ({ kind: "scan", item })),
    ...(settings.scenario === "late" ? [{ kind: "update" } as const] : []),
  ];
}

export type Outcome = "consumed" | "promoted" | "harmed" | "held" | "isolated" | "pulled" | "idle";
export type Place = "none" | "quarantine" | "trusted" | "isolated";

export type Lane = {
  outcome: Outcome | null;
  places: readonly Place[];
  /** The artifact the last event acted on. */
  touched: number | null;
  consumedClean: number;
  consumedInfected: number;
  isolated: number;
};

export type QuarantineState = {
  step: number;
  total: number;
  last: QuarantineEvent | null;
  without: Lane;
  with: Lane;
};

const initialLane = (count: number): Lane => ({
  outcome: null, places: Array.from({ length: count }, (): Place => "none"), touched: null, consumedClean: 0, consumedInfected: 0, isolated: 0,
});

const place = (places: readonly Place[], item: number, value: Place) => places.map((current, index) => index === item ? value : current);

/** The consumers use an artifact as soon as it is in the trusted store. */
function consume(lane: Lane, item: number, artifact: Artifact, outcome: Outcome): Lane {
  return {
    ...lane,
    outcome: artifact.infected ? "harmed" : outcome,
    places: place(lane.places, item, "trusted"),
    touched: item,
    consumedClean: lane.consumedClean + (artifact.infected ? 0 : 1),
    consumedInfected: lane.consumedInfected + (artifact.infected ? 1 : 0),
  };
}

function reduce(lane: Lane, event: QuarantineEvent, withPattern: boolean, list: readonly Artifact[]): Lane {
  switch (event.kind) {
    case "arrive":
      return withPattern
        ? { ...lane, outcome: "held", places: place(lane.places, event.item, "quarantine"), touched: event.item }
        : consume(lane, event.item, list[event.item], "consumed");
    case "scan": {
      if (!withPattern) return { ...lane, outcome: "idle", touched: event.item };
      const artifact = list[event.item];
      return artifact.infected && artifact.known
        ? { ...lane, outcome: "isolated", places: place(lane.places, event.item, "isolated"), touched: event.item, isolated: lane.isolated + 1 }
        : consume(lane, event.item, artifact, "promoted");
    }
    case "update": {
      const item = withPattern ? lane.places.findIndex((current, index) => current === "trusted" && list[index].infected) : -1;
      if (item < 0) return { ...lane, outcome: "idle", touched: null };
      return { ...lane, outcome: "pulled", places: place(lane.places, item, "isolated"), touched: item, isolated: lane.isolated + 1 };
    }
  }
}

export const quarantineModel: StepModel<QuarantineSettings, QuarantineState> = {
  initial: settings => ({ step: 0, total: timeline(settings).length, last: null, without: initialLane(artifacts(settings).length), with: initialLane(artifacts(settings).length) }),
  advance(previous, settings) {
    const event = timeline(settings)[previous.step];
    if (!event) return previous;
    const list = artifacts(settings);
    return {
      ...previous,
      step: previous.step + 1,
      last: event,
      without: reduce(previous.without, event, false, list),
      with: reduce(previous.with, event, true, list),
    };
  },
  isComplete: state => state.step >= state.total,
};

export function replay(settings: QuarantineSettings, step: number): readonly QuarantineState[] {
  const states = [quarantineModel.initial(settings)];
  while (states.length <= step) states.push(quarantineModel.advance(states[states.length - 1], settings));
  return states;
}
