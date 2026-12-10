import type { StepModel } from "../../simulation/useSimulation";

export const scenarios = ["staggered", "simultaneous", "hot", "hotLimited"] as const;
export type Scenario = typeof scenarios[number];
export type ConsolidationConfig = { scenario: Scenario; tasks: number; capacity: number; spike: number };
export const defaultConsolidationConfig: ConsolidationConfig = { scenario: "staggered", tasks: 4, capacity: 100, spike: 50 };

export const baseline = 10;
export const spikeStart = 2;
export const spikeLength = 2;
export const hotSpikeLength = 4;
export const hotFactor = 2;

export const placements = ["separate", "shared"] as const;
export type Placement = typeof placements[number];

export type TaskView = { demand: number; served: number; spiking: boolean };

export type Lane = {
  tasks: readonly TaskView[];
  hosts: number;
  hostLoad: readonly number[];
  unserved: number;
  unservedPerStep: readonly number[];
  servedTotal: number;
  capacityTotal: number;
};

export type ConsolidationState = { step: number; endStep: number; separate: Lane; shared: Lane };

const isHot = (scenario: Scenario) => scenario === "hot" || scenario === "hotLimited";

export function lastSpikeStep({ scenario, tasks }: ConsolidationConfig) {
  if (isHot(scenario)) return spikeStart + hotSpikeLength - 1;
  if (scenario === "simultaneous") return spikeStart + spikeLength - 1;
  return spikeStart + spikeLength * tasks - 1;
}

export function isSpiking(config: ConsolidationConfig, task: number, step: number) {
  const first = config.scenario === "staggered" ? spikeStart + spikeLength * task : spikeStart;
  const length = isHot(config.scenario) ? hotSpikeLength : spikeLength;
  if (isHot(config.scenario) && task !== 0) return false;
  return step >= first && step < first + length;
}

export function demandOf(config: ConsolidationConfig, spiking: boolean) {
  const factor = isHot(config.scenario) ? hotFactor : 1;
  return baseline + (spiking ? config.spike * factor : 0);
}

// Every task gets its share of the capacity in proportion to its demand; rounding leftovers go to the largest remainders.
function proportional(demands: readonly number[], capacity: number) {
  const total = demands.reduce((sum, demand) => sum + demand, 0);
  if (total <= capacity) return [...demands];
  const served = demands.map(demand => Math.floor(demand * capacity / total));
  const byRemainder = demands.map((demand, index) => ({ index, remainder: demand * capacity % total }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  const leftover = capacity - served.reduce((sum, value) => sum + value, 0);
  for (const { index } of byRemainder.slice(0, leftover)) served[index] += 1;
  return served;
}

// Max-min fair sharing: a per-task limit that lets small tasks keep what they need.
function fairShare(demands: readonly number[], capacity: number) {
  const served = demands.map(() => 0);
  const order = demands.map((demand, index) => ({ demand, index })).sort((a, b) => a.demand - b.demand || a.index - b.index);
  let remaining = capacity;
  order.forEach(({ demand, index }, position) => {
    served[index] = Math.min(demand, Math.floor(remaining / (order.length - position)));
    remaining -= served[index];
  });
  return served;
}

function emptyLane(config: ConsolidationConfig, placement: Placement): Lane {
  const hosts = placement === "separate" ? config.tasks : 1;
  return {
    tasks: Array.from({ length: config.tasks }, () => ({ demand: baseline, served: baseline, spiking: false })),
    hosts,
    hostLoad: placement === "separate" ? Array.from({ length: hosts }, () => baseline) : [config.tasks * baseline],
    unserved: 0,
    unservedPerStep: [],
    servedTotal: 0,
    capacityTotal: 0,
  };
}

function advanceLane(lane: Lane, placement: Placement, step: number, config: ConsolidationConfig): Lane {
  const spiking = lane.tasks.map((_, task) => isSpiking(config, task, step));
  const demands = spiking.map(isTaskSpiking => demandOf(config, isTaskSpiking));
  const served = placement === "separate"
    ? demands.map(demand => Math.min(demand, config.capacity))
    : (config.scenario === "hotLimited" ? fairShare : proportional)(demands, config.capacity);
  const tasks = demands.map((demand, task): TaskView => ({ demand, served: served[task], spiking: spiking[task] }));
  const servedNow = served.reduce((sum, value) => sum + value, 0);
  const unserved = demands.reduce((sum, demand) => sum + demand, 0) - servedNow;
  return {
    tasks,
    hosts: lane.hosts,
    hostLoad: placement === "separate" ? served : [servedNow],
    unserved: lane.unserved + unserved,
    unservedPerStep: [...lane.unservedPerStep, unserved],
    servedTotal: lane.servedTotal + servedNow,
    capacityTotal: lane.capacityTotal + lane.hosts * config.capacity,
  };
}

export function averageUtilization(lane: Lane) {
  return lane.capacityTotal === 0 ? 0 : Math.round(100 * lane.servedTotal / lane.capacityTotal);
}

export const consolidationModel: StepModel<ConsolidationConfig, ConsolidationState> = {
  initial: config => ({
    step: 0,
    endStep: lastSpikeStep(config) + 2,
    separate: emptyLane(config, "separate"),
    shared: emptyLane(config, "shared"),
  }),
  advance(previous, config) {
    const step = previous.step + 1;
    return {
      step,
      endStep: previous.endStep,
      separate: advanceLane(previous.separate, "separate", step, config),
      shared: advanceLane(previous.shared, "shared", step, config),
    };
  },
  isComplete: state => state.step >= state.endStep,
};
