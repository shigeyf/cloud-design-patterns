import type { StepModel } from "../../simulation/useSimulation";

export const sliceIds = ["catalog", "cart", "checkout", "reports"] as const;
export type SliceId = (typeof sliceIds)[number];
export const sliceCounts = [2, 3, 4] as const;
export type SliceCount = (typeof sliceCounts)[number];

// Virtual share of requests per slice, so each slice carries a different amount of traffic. Not measured data.
const trafficShares: Record<SliceCount, readonly number[]> = {
  2: [60, 40],
  3: [50, 30, 20],
  4: [40, 25, 20, 15],
};

export type StranglerConfig = {
  slices: SliceCount;
  /** 1-based index of the slice that ships with a defect, or 0 for none. */
  defect: number;
};

export const defaultStranglerConfig: StranglerConfig = { slices: 4, defect: 3 };

export const normalizeConfig = ({ slices, defect }: StranglerConfig): StranglerConfig => ({
  slices,
  defect: Number.isInteger(defect) && defect >= 1 && defect <= slices ? defect : 0,
});

export const sliceTraffic = (slices: SliceCount, index: number) => trafficShares[slices][index] ?? 0;

/** A step of the facade timeline: nothing moves, one slice goes live on the new system, or one slice is routed back. */
export type FacadeEvent =
  | { kind: "start" }
  | { kind: "migrate"; slice: number }
  | { kind: "rollback"; slice: number };

export function timeline({ slices, defect }: StranglerConfig): readonly FacadeEvent[] {
  const events: FacadeEvent[] = [{ kind: "start" }];
  for (let slice = 1; slice <= slices; slice++) {
    events.push({ kind: "migrate", slice });
    if (slice === defect) events.push({ kind: "rollback", slice });
  }
  return events;
}

export const lastStepOf = (config: StranglerConfig) => timeline(config).length - 1;

export type StranglerState = { step: number; lastStep: number };

export const stranglerModel: StepModel<StranglerConfig, StranglerState> = {
  initial: config => ({ step: 0, lastStep: lastStepOf(config) }),
  advance: (previous, config) => ({ ...previous, step: Math.min(previous.step + 1, lastStepOf(config)) }),
  isComplete: state => state.step >= state.lastStep,
};

export type BigBangPhase = "waiting" | "cutover" | "rollback";

/** The big-bang lane waits while the facade lane migrates slice by slice, switches everything at once, then (if defective) reverts everything. */
export function bigBangPhase(config: StranglerConfig, step: number): BigBangPhase {
  return step < config.slices ? "waiting" : step === config.slices ? "cutover" : "rollback";
}

export type Narration = {
  facade: {
    kind: FacadeEvent["kind"];
    slice: number;
    share: number;
    defective: boolean;
    /** Slices still served by the new system after this step, excluding the one this step is about. */
    othersOnNew: number;
  };
  bigBang: { phase: BigBangPhase; step: number; defect: number; share: number; total: number };
};

export function narrate(input: StranglerConfig, step: number): Narration {
  const config = normalizeConfig(input);
  const event = timeline(config)[Math.min(step, lastStepOf(config))];
  const slice = event.kind === "start" ? 0 : event.slice;
  const onNew = evaluateLane(config, step, true).slices.filter((item, index) => item.route === "new" && index + 1 !== slice);
  return {
    facade: {
      kind: event.kind,
      slice,
      share: slice > 0 ? sliceTraffic(config.slices, slice - 1) : 0,
      defective: event.kind === "migrate" && slice === config.defect,
      othersOnNew: onNew.length,
    },
    bigBang: {
      phase: bigBangPhase(config, step),
      step,
      defect: config.defect,
      share: config.defect > 0 ? sliceTraffic(config.slices, config.defect - 1) : 0,
      total: config.slices,
    },
  };
}

export type SliceState = "legacy" | "live" | "defective" | "rolledBack";

export type SliceOutcome = {
  id: SliceId;
  traffic: number;
  route: "legacy" | "new";
  state: SliceState;
};

export type LaneOutcome = {
  slices: readonly SliceOutcome[];
  /** Share of requests currently served by the new system. */
  newShare: number;
  /** Largest share of requests that reached a defective slice on the new system so far. */
  impactedPeak: number;
  /** Share of requests that currently reach a defective slice. */
  impacted: number;
  rolledBack: number;
};

export function evaluateLane(input: StranglerConfig, step: number, facade: boolean): LaneOutcome {
  const config = normalizeConfig(input);
  const { slices, defect } = config;
  const events = timeline(config).slice(1, step + 1);
  const migrated = new Set<number>();
  const rolledBack = new Set<number>();
  if (facade) {
    for (const event of events) {
      if (event.kind === "migrate") migrated.add(event.slice);
      if (event.kind === "rollback") rolledBack.add(event.slice);
    }
  } else if (bigBangPhase(config, step) !== "waiting") {
    for (let slice = 1; slice <= slices; slice++) migrated.add(slice);
    if (bigBangPhase(config, step) === "rollback") for (const slice of migrated) rolledBack.add(slice);
  }
  const outcomes = Array.from({ length: slices }, (_, index): SliceOutcome => {
    const slice = index + 1;
    const traffic = sliceTraffic(slices, index);
    const reverted = rolledBack.has(slice);
    const live = migrated.has(slice) && !reverted;
    const state: SliceState = reverted ? "rolledBack" : !live ? "legacy" : slice === defect ? "defective" : "live";
    return { id: sliceIds[index], traffic, route: live ? "new" : "legacy", state };
  });
  const sum = (items: readonly SliceOutcome[]) => items.reduce((total, item) => total + item.traffic, 0);
  const defectiveShare = defect > 0 && migrated.has(defect) ? sliceTraffic(slices, defect - 1) : 0;
  return {
    slices: outcomes,
    newShare: sum(outcomes.filter(item => item.route === "new")),
    impactedPeak: defectiveShare,
    impacted: sum(outcomes.filter(item => item.state === "defective")),
    rolledBack: rolledBack.size,
  };
}
