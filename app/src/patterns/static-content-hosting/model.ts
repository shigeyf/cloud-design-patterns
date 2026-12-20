import type { StepModel } from "../../simulation/useSimulation";

export const scenarios = ["steady", "unversioned", "purge", "versioned"] as const;
export type Scenario = typeof scenarios[number];
export type HostingConfig = { scenario: Scenario; share: number; ttl: number; traffic: number };
export const defaultHostingConfig: HostingConfig = { scenario: "steady", share: 70, ttl: 5, traffic: 20 };

export const appCapacity = 16;
export const appLatency = 10;
export const edgeLatency = 2;
export const originLatency = 12;
export const deployStep = 3;
export const purgeDelay = 1;

export const paths = ["direct", "offloaded"] as const;
export type Path = typeof paths[number];

export type CacheEntry = { version: number; filledAt: number };

export type Lane = {
  staticRequests: number;
  dynamicRequests: number;
  appReceived: number;
  load: number;
  backlog: number;
  staticLatency: number;
  dynamicLatency: number;
  hits: number;
  misses: number;
  stale: number;
  cache: CacheEntry | null;
  totalHits: number;
  totalMisses: number;
  totalStale: number;
  staticLatencyPerStep: readonly number[];
};

export type HostingState = { step: number; endStep: number; originVersion: number; direct: Lane; offloaded: Lane };

export function endStep({ scenario, ttl }: HostingConfig) {
  return scenario === "steady" ? ttl + 3 : Math.max(deployStep, 1 + ttl) + 3;
}

export function split({ share, traffic }: HostingConfig) {
  const staticRequests = Math.round(traffic * share / 100);
  return { staticRequests, dynamicRequests: traffic - staticRequests };
}

export function hitRatio(lane: Lane) {
  const total = lane.totalHits + lane.totalMisses;
  return total === 0 ? 0 : Math.round(100 * lane.totalHits / total);
}

const queueLatency = (backlog: number) => Math.round(appLatency * (1 + backlog / appCapacity));

function emptyLane(config: HostingConfig): Lane {
  return {
    ...split(config),
    appReceived: 0, load: 0, backlog: 0, staticLatency: appLatency, dynamicLatency: appLatency,
    hits: 0, misses: 0, stale: 0, cache: null, totalHits: 0, totalMisses: 0, totalStale: 0, staticLatencyPerStep: [],
  };
}

// A purge reaches the edge after a delay; versioned URLs make a new cache key for each content version.
function isFresh(cache: CacheEntry, step: number, originVersion: number, config: HostingConfig) {
  if (step - cache.filledAt >= config.ttl) return false;
  if (config.scenario === "versioned") return cache.version === originVersion;
  return !(config.scenario === "purge" && step >= deployStep + purgeDelay && cache.filledAt < deployStep + purgeDelay);
}

function advanceDirect(lane: Lane, config: HostingConfig): Lane {
  const demand = split(config);
  const appReceived = demand.staticRequests + demand.dynamicRequests;
  const backlog = Math.max(0, lane.backlog + appReceived - appCapacity);
  const latency = queueLatency(backlog);
  return {
    ...lane, ...demand, appReceived, load: Math.round(100 * appReceived / appCapacity), backlog,
    staticLatency: latency, dynamicLatency: latency,
    staticLatencyPerStep: [...lane.staticLatencyPerStep, latency],
  };
}

function advanceOffloaded(lane: Lane, step: number, originVersion: number, config: HostingConfig): Lane {
  const demand = split(config);
  const cached = lane.cache !== null && isFresh(lane.cache, step, originVersion, config) ? lane.cache : null;
  const misses = cached ? 0 : 1;
  const hits = demand.staticRequests - misses;
  const cache = cached ?? { version: originVersion, filledAt: step };
  const stale = cached && cached.version !== originVersion ? hits : 0;
  const backlog = Math.max(0, lane.backlog + demand.dynamicRequests - appCapacity);
  const staticLatency = Math.round((hits * edgeLatency + misses * originLatency) / demand.staticRequests);
  return {
    ...lane, ...demand, appReceived: demand.dynamicRequests, load: Math.round(100 * demand.dynamicRequests / appCapacity), backlog,
    staticLatency, dynamicLatency: queueLatency(backlog), hits, misses, stale, cache,
    totalHits: lane.totalHits + hits, totalMisses: lane.totalMisses + misses, totalStale: lane.totalStale + stale,
    staticLatencyPerStep: [...lane.staticLatencyPerStep, staticLatency],
  };
}

export const hostingModel: StepModel<HostingConfig, HostingState> = {
  initial: config => ({ step: 0, endStep: endStep(config), originVersion: 1, direct: emptyLane(config), offloaded: emptyLane(config) }),
  advance(previous, config) {
    const step = previous.step + 1;
    const originVersion = config.scenario !== "steady" && step >= deployStep ? 2 : 1;
    return {
      step,
      endStep: previous.endStep,
      originVersion,
      direct: advanceDirect(previous.direct, config),
      offloaded: advanceOffloaded(previous.offloaded, step, originVersion, config),
    };
  },
  isComplete: state => state.step >= state.endStep,
};
