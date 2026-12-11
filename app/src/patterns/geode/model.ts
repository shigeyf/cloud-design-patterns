import type { StepModel } from "../../simulation/useSimulation";

export const scenarios = ["latency", "outage", "writes"] as const;
export type Scenario = typeof scenarios[number];
export type GeodeConfig = { scenario: Scenario; geodes: number; duration: number; lag: number };
export const defaultGeodeConfig: GeodeConfig = { scenario: "latency", geodes: 3, duration: 3, lag: 2 };

export const laneKinds = ["single", "geodes"] as const;
export type LaneKind = typeof laneKinds[number];

// Users and datacenters share these four regions. Geodes are deployed in this order, and the single backend sits in the first.
export const regions = ["na", "eu", "asia", "sa"] as const;
export type RegionId = typeof regions[number];
export const homeRegion = 0;
// Virtual one-way latency units between regions. They show relative distance, not Azure measurements.
const distance = [
  [1, 4, 7, 3],
  [4, 1, 6, 5],
  [7, 6, 1, 9],
  [3, 5, 9, 1],
] as const;

export const requestsPerRegion = 2;
export const faultStart = 3;
export const writeStep = 3;
export const endStep = 8;

export type ItemValue = "initial" | RegionId;
export type Write = { backend: number; value: ItemValue };
export type Backend = { region: number; down: boolean; requests: number; value: ItemValue };
export type UserResult = { target: number | null; latency: number | null };
export type StepRecord = { latency: number | null; failed: number };

export type Lane = {
  backends: readonly Backend[];
  users: readonly UserResult[];
  writes: readonly Write[];
  served: number;
  failed: number;
  latency: number | null;
  outOfSync: number;
  history: readonly StepRecord[];
};

export type GeodeState = { step: number; faultActive: boolean; single: Lane; geodes: Lane };

export function lastFaultStep(config: GeodeConfig) {
  return faultStart + config.duration - 1;
}

export function convergenceStep(config: GeodeConfig) {
  return writeStep + config.lag;
}

export function hasConflict(lane: Lane) {
  return new Set(lane.writes.map(write => write.backend)).size > 1;
}

const lastWrite = (writes: readonly Write[]) => writes.at(-1)?.value ?? null;

export function winner(lane: Lane): ItemValue | null {
  return lastWrite(lane.writes);
}

// A geode that took a write shows it right away; the others catch up once replication completes.
function itemValue(backend: number, step: number, writes: readonly Write[], config: GeodeConfig): ItemValue {
  if (step >= convergenceStep(config)) return lastWrite(writes) ?? "initial";
  return writes.filter(write => write.backend === backend).at(-1)?.value ?? "initial";
}

function nearest(user: number, candidates: readonly Backend[]) {
  const healthy = candidates.flatMap((backend, index) => backend.down ? [] : [index]);
  if (healthy.length === 0) return null;
  return healthy.reduce((best, index) =>
    distance[user][candidates[index].region] < distance[user][candidates[best].region] ? index : best);
}

function emptyLane(count: number): Lane {
  return {
    backends: Array.from({ length: count }, (_, region) => ({ region, down: false, requests: 0, value: "initial" })),
    users: regions.map(() => ({ target: null, latency: null })),
    writes: [],
    served: 0,
    failed: 0,
    latency: null,
    outOfSync: 0,
    history: [],
  };
}

function advanceLane(previous: Lane, kind: LaneKind, config: GeodeConfig, step: number, failing: boolean): Lane {
  const backends = previous.backends.map(backend => ({ ...backend, down: failing && backend.region === homeRegion }));
  // The router only knows about health from the previous step, so it needs one step to notice a change.
  const routing = previous.backends;
  const users = regions.map((_, user): UserResult => {
    const target = kind === "single" ? 0 : nearest(user, routing);
    if (target === null || backends[target].down) return { target, latency: null };
    return { target, latency: distance[user][backends[target].region] };
  });
  const writing = config.scenario === "writes" && step === writeStep;
  const writes = writing
    ? [regions.indexOf("asia"), regions.indexOf("eu")].flatMap(user => users[user].target === null ? [] : [{ backend: users[user].target, value: regions[user] }])
    : previous.writes;
  const next = backends.map((backend, index): Backend => ({
    ...backend,
    requests: users.filter(user => user.target === index).length * requestsPerRegion,
    value: itemValue(index, step, writes, config),
  }));
  const ok = users.filter(user => user.latency !== null);
  const latency = ok.length === 0 ? null : ok.reduce((sum, user) => sum + (user.latency ?? 0), 0) / ok.length;
  const failed = (users.length - ok.length) * requestsPerRegion;
  const final = lastWrite(writes);
  return {
    backends: next,
    users,
    writes,
    served: previous.served + ok.length * requestsPerRegion,
    failed: previous.failed + failed,
    latency,
    outOfSync: final ? next.filter(backend => backend.value !== final).length : 0,
    history: [...previous.history, { latency, failed }],
  };
}

export const geodeModel: StepModel<GeodeConfig, GeodeState> = {
  initial: config => ({ step: 0, faultActive: false, single: emptyLane(1), geodes: emptyLane(config.geodes) }),
  advance(previous, config) {
    const step = previous.step + 1;
    const faultActive = config.scenario === "outage" && step >= faultStart && step <= lastFaultStep(config);
    return {
      step,
      faultActive,
      single: advanceLane(previous.single, "single", config, step, faultActive),
      geodes: advanceLane(previous.geodes, "geodes", config, step, faultActive),
    };
  },
  isComplete: state => state.step >= endStep,
};
