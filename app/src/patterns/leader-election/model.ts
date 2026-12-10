import type { StepModel } from "../../simulation/useSimulation";

export const scenarios = ["crash", "uncoordinated", "stall", "guarded"] as const;
export type Scenario = typeof scenarios[number];
export type LeaderConfig = { scenario: Scenario; lease: number; outage: number };
export const defaultLeaderConfig: LeaderConfig = { scenario: "crash", lease: 6, outage: 8 };

export const faultStart = 4;
export const instanceNames = ["A", "B", "C"] as const;
export const instanceCount = instanceNames.length;
export const laneKinds = ["baseline", "election"] as const;
export type LaneKind = typeof laneKinds[number];

export type Health = "up" | "down" | "stalled";
export type LeaseAction = "none" | "acquired" | "renewed" | "refused" | "lost" | "stopped";
export type Role = "leader" | "candidate" | "stale" | "coordinator" | "idle" | "worker" | "none";
export type Note = "elected" | "steady" | "waiting" | "failover" | "reacquired" | "stale" | "stopped" | "resumed";

export type InstanceView = { health: Health; role: Role; lease: LeaseAction; executed: boolean };
export type Lane = {
  instances: readonly InstanceView[];
  gaps: number;
  worked: number;
  duplicates: number;
  history: readonly (readonly number[])[];
};
export type Lease = { holder: number | null; expiresAt: number };
type Book = { believes: boolean; lastRenew: number };
export type ElectionLane = Lane & { lease: Lease; book: readonly Book[]; note: Note };
export type LeaderState = { step: number; endStep: number; baseline: Lane; election: ElectionLane };

// The leader renews about once per third of the lease, so one missed renewal does not lose it.
export const renewEvery = (lease: number) => Math.max(1, Math.floor(lease / 3));
export const lastFaultStep = (config: LeaderConfig) => faultStart + config.outage - 1;

function healthOf(index: number, step: number, config: LeaderConfig): Health {
  if (index !== 0 || step < faultStart || step > lastFaultStep(config)) return "up";
  return config.scenario === "crash" || config.scenario === "uncoordinated" ? "down" : "stalled";
}

function tally(lane: Lane, instances: readonly InstanceView[], executors: readonly number[]): Lane {
  return {
    instances,
    gaps: lane.gaps + Number(executors.length === 0),
    worked: lane.worked + Number(executors.length > 0),
    duplicates: lane.duplicates + Math.max(0, executors.length - 1),
    history: [...lane.history, executors],
  };
}

function advanceBaseline(lane: Lane, step: number, config: LeaderConfig): Lane {
  const everyone = config.scenario === "uncoordinated";
  const executors: number[] = [];
  const instances = lane.instances.map((_, index): InstanceView => {
    const health = healthOf(index, step, config);
    const executed = health === "up" && (everyone || index === 0);
    if (executed) executors.push(index);
    const role: Role = health === "down" ? "none" : everyone ? "worker" : index === 0 ? "coordinator" : "idle";
    return { health, role, lease: "none", executed };
  });
  return tally(lane, instances, executors);
}

function advanceElection(lane: ElectionLane, step: number, config: LeaderConfig): ElectionLane {
  const healths = lane.instances.map((_, index) => healthOf(index, step, config));
  const book = lane.book.map((entry, index) => healths[index] === "down" ? { ...entry, believes: false } : { ...entry });
  const actions = healths.map((): LeaseAction => "none");
  const executors: number[] = [];
  const stale: number[] = [];
  let lease = lane.lease;

  for (const [index, entry] of book.entries()) {
    if (!entry.believes || healths[index] !== "up") continue;
    // A guarded leader checks its own lease validity before it touches the resource.
    if (config.scenario === "guarded" && step >= entry.lastRenew + config.lease) {
      entry.believes = false;
      actions[index] = "stopped";
      continue;
    }
    executors.push(index);
    if (lease.holder !== index) stale.push(index);
    if (step - entry.lastRenew < renewEvery(config.lease)) continue;
    // An expired lease can still be renewed while nobody else has acquired it.
    if (lease.holder === index) {
      lease = { holder: index, expiresAt: step + config.lease };
      entry.lastRenew = step;
      actions[index] = "renewed";
    } else {
      entry.believes = false;
      actions[index] = "lost";
    }
  }

  const available = lease.holder === null || step >= lease.expiresAt;
  let acquired: number | null = null;
  for (const [index, entry] of book.entries()) {
    if (entry.believes || healths[index] !== "up") continue;
    if (available && acquired === null) {
      acquired = index;
      lease = { holder: index, expiresAt: step + config.lease };
      Object.assign(entry, { believes: true, lastRenew: step });
      actions[index] = "acquired";
      executors.push(index);
    } else if (actions[index] === "none") {
      actions[index] = "refused";
    }
  }
  executors.sort((a, b) => a - b);

  const instances = healths.map((health, index): InstanceView => ({
    health,
    role: stale.includes(index) ? "stale" : book[index].believes ? "leader" : health === "down" ? "none" : "candidate",
    lease: actions[index],
    executed: executors.includes(index),
  }));
  const resumed = healthOf(0, step - 1, config) !== "up" && executors.includes(0) && lease.holder === 0 && acquired === null;
  const note: Note = stale.length > 0 ? "stale"
    : actions.includes("stopped") ? "stopped"
    : acquired !== null ? (step === 1 ? "elected" : acquired === lane.lease.holder ? "reacquired" : "failover")
    : resumed ? "resumed"
    : executors.length === 0 ? "waiting"
    : "steady";
  return { ...tally(lane, instances, executors), lease, book, note };
}

function emptyLane(role: (index: number) => Role): Lane {
  const instances = Array.from({ length: instanceCount }, (_, index): InstanceView => ({ health: "up", role: role(index), lease: "none", executed: false }));
  return { instances, gaps: 0, worked: 0, duplicates: 0, history: [] };
}

export const leaderModel: StepModel<LeaderConfig, LeaderState> = {
  initial: config => ({
    step: 0,
    endStep: faultStart + Math.max(config.outage, config.lease) + 3,
    baseline: emptyLane(index => config.scenario === "uncoordinated" ? "worker" : index === 0 ? "coordinator" : "idle"),
    election: {
      ...emptyLane(() => "candidate"),
      lease: { holder: null, expiresAt: 0 },
      book: Array.from({ length: instanceCount }, () => ({ believes: false, lastRenew: 0 })),
      note: "steady",
    },
  }),
  advance(previous, config) {
    const step = previous.step + 1;
    return {
      step,
      endStep: previous.endStep,
      baseline: advanceBaseline(previous.baseline, step, config),
      election: advanceElection(previous.election, step, config),
    };
  },
  isComplete: state => state.step >= state.endStep,
};
