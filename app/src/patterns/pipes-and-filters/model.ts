import type { StepModel } from "../../simulation/useSimulation";

export type PipesScenario = "balanced" | "slowStage" | "scaleOut";

export type PipesSettings = {
  interval: number;
  slowDuration: number;
  slowInstances: number;
};

export type PipesConfig = { scenario: PipesScenario; settings: Readonly<PipesSettings> };

export const defaultPipesSettings: Readonly<PipesSettings> = { interval: 1, slowDuration: 3, slowInstances: 3 };

export const messageCount = 8;
export const pipeBacklogThreshold = 2;

export type Stage = { duration: number; instances: number };
export type Job = { arrival: number; remaining: number };

export type StageState = {
  /** Arrival steps of the messages waiting in this stage's input pipe after pickup. */
  waiting: readonly number[];
  busy: readonly Job[];
  /** Instances that did work in this step, including jobs that finished. */
  working: number;
  incoming: number;
  started: number;
  /** Arrival steps of the messages this stage finished in this step. */
  finished: readonly number[];
};

export type LaneState = {
  stages: readonly StageState[];
  completed: number;
  latencySum: number;
  maxDepth: number;
  finishedAt: number | null;
};

export type PipesState = {
  step: number;
  arrived: number;
  monolith: LaneState;
  pipeline: LaneState;
};

export function laneStages({ scenario, settings }: PipesConfig) {
  const middle = scenario === "balanced" ? 1 : settings.slowDuration;
  const pipeline: readonly Stage[] = [
    { duration: 1, instances: 1 },
    { duration: middle, instances: scenario === "scaleOut" ? settings.slowInstances : 1 },
    { duration: 1, instances: 1 },
  ];
  const monolith: readonly Stage[] = [{ duration: pipeline.reduce((sum, stage) => sum + stage.duration, 0), instances: 1 }];
  return { monolith, pipeline };
}

export function arrivalsAt(step: number, interval: number) {
  const last = (messageCount - 1) * interval + 1;
  return step <= last && (step - 1) % interval === 0 ? 1 : 0;
}

function emptyLane(stageCount: number): LaneState {
  const stage: StageState = { waiting: [], busy: [], working: 0, incoming: 0, started: 0, finished: [] };
  return { stages: Array.from({ length: stageCount }, () => stage), completed: 0, latencySum: 0, maxDepth: 0, finishedAt: null };
}

function advanceStage(previous: StageState, stage: Stage, incoming: readonly number[]): StageState {
  const queue = [...previous.waiting, ...incoming];
  const started = queue.splice(0, stage.instances - previous.busy.length);
  const working = [
    ...previous.busy,
    ...started.map(arrival => ({ arrival, remaining: stage.duration })),
  ].map(job => ({ ...job, remaining: job.remaining - 1 }));
  return {
    waiting: queue,
    busy: working.filter(job => job.remaining > 0),
    working: working.length,
    incoming: incoming.length,
    started: started.length,
    finished: working.filter(job => job.remaining === 0).map(job => job.arrival),
  };
}

function advanceLane(previous: LaneState, stages: readonly Stage[], step: number, arrivals: number, total: number): LaneState {
  const stageStates = stages.map((stage, index) => {
    const incoming = index === 0 ? Array.from({ length: arrivals }, () => step) : previous.stages[index - 1].finished;
    return advanceStage(previous.stages[index], stage, incoming);
  });
  const done = stageStates.at(-1)?.finished ?? [];
  const completed = previous.completed + done.length;
  return {
    stages: stageStates,
    completed,
    latencySum: previous.latencySum + done.reduce((sum, arrival) => sum + step - arrival + 1, 0),
    maxDepth: Math.max(previous.maxDepth, ...stageStates.map(state => state.waiting.length)),
    finishedAt: previous.finishedAt ?? (completed === total ? step : null),
  };
}

export const pipesModel: StepModel<PipesConfig, PipesState> = {
  initial: config => {
    const { monolith, pipeline } = laneStages(config);
    return { step: 0, arrived: 0, monolith: emptyLane(monolith.length), pipeline: emptyLane(pipeline.length) };
  },
  advance(previous, config) {
    const step = previous.step + 1;
    const arrivals = arrivalsAt(step, config.settings.interval);
    const { monolith, pipeline } = laneStages(config);
    return {
      step,
      arrived: previous.arrived + arrivals,
      monolith: advanceLane(previous.monolith, monolith, step, arrivals, messageCount),
      pipeline: advanceLane(previous.pipeline, pipeline, step, arrivals, messageCount),
    };
  },
  isComplete: state => state.monolith.finishedAt !== null && state.pipeline.finishedAt !== null,
};
