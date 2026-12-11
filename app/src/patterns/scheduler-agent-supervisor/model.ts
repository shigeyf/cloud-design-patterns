import type { StepModel } from "../../simulation/useSimulation";

export const scenarios = ["transient", "permanent", "slow", "idempotent"] as const;
export type Scenario = typeof scenarios[number];
export type SupervisorConfig = { scenario: Scenario; timeout: number; retries: number };
export const defaultSupervisorConfig: SupervisorConfig = { scenario: "transient", timeout: 2, retries: 3 };

export const stepCount = 3;
export const chargeStep = 1;
export const transientFaults = 2;
export const laneKinds = ["baseline", "supervised"] as const;
export type LaneKind = typeof laneKinds[number];

export type StepStatus = "waiting" | "running" | "done" | "failed" | "undone";
export type AgentState = "idle" | "working" | "crashed" | "slow";
export type TaskStatus = "running" | "completed" | "compensating" | "cancelled";
export type EventKind = "dispatch" | "retry" | "response" | "ignored" | "giveUp" | "compensate" | "completed" | "cancelled";

export type StepView = { status: StepStatus; attempts: number; deadline: number | null; agent: AgentState };
export type LaneEvent = { kind: EventKind; step: number; count?: number; deadline?: number | null; failing?: boolean };
export type LogEntry = LaneEvent & { tick: number };
// respondsAt is null when the agent dies before it answers; late marks an agent that answers after the complete-by time.
type Attempt = { step: number; number: number; respondsAt: number | null; late: boolean };

export type Lane = {
  steps: readonly StepView[];
  task: TaskStatus;
  charges: number;
  retries: number;
  events: readonly LaneEvent[];
  log: readonly LogEntry[];
  attempts: readonly Attempt[];
};
export type SupervisorState = { step: number; doneAt: number | null; baseline: Lane; supervised: Lane };

function plan(step: number, number: number, sentAt: number, config: SupervisorConfig): Attempt {
  const normal = { step, number, respondsAt: sentAt + 1, late: false };
  if (step !== chargeStep) return normal;
  switch (config.scenario) {
    case "transient": return number <= transientFaults ? { ...normal, respondsAt: null } : normal;
    case "permanent": return { ...normal, respondsAt: null };
    case "slow":
    case "idempotent": return number === 1 ? { ...normal, respondsAt: sentAt + config.timeout + 1, late: true } : normal;
  }
}

function agentOf(step: StepView, latest: Attempt | undefined): AgentState {
  if (!latest || (step.status !== "running" && step.status !== "failed")) return "idle";
  if (latest.respondsAt === null) return "crashed";
  return latest.late ? "slow" : "working";
}

const isTerminal = (task: TaskStatus) => task === "completed" || task === "cancelled";

function advanceLane(lane: Lane, tick: number, config: SupervisorConfig, supervised: boolean): Lane {
  const steps = lane.steps.map(step => ({ ...step }));
  const attempts = [...lane.attempts];
  const events: LaneEvent[] = [];
  let { task, charges, retries } = lane;

  const dispatch = (index: number, kind: "dispatch" | "retry") => {
    const number = steps[index].attempts + 1;
    const attempt = plan(index, number, tick, config);
    const deadline = supervised ? tick + config.timeout : null;
    attempts.push(attempt);
    steps[index] = { ...steps[index], status: "running", attempts: number, deadline };
    events.push({ kind, step: index, count: number - 1, deadline, failing: attempt.respondsAt === null });
  };

  if (tick === 1) dispatch(0, "dispatch");

  for (const attempt of lane.attempts.filter(({ respondsAt }) => respondsAt === tick)) {
    // The agent has applied the charge even when the Scheduler has stopped waiting for it.
    if (attempt.step === chargeStep && (config.scenario !== "idempotent" || charges === 0)) charges++;
    const step = steps[attempt.step];
    if (task !== "running" || step.status !== "running" || step.attempts !== attempt.number) {
      events.push({ kind: "ignored", step: attempt.step });
      continue;
    }
    steps[attempt.step] = { ...step, status: "done", deadline: null };
    events.push({ kind: "response", step: attempt.step });
    if (attempt.step + 1 < stepCount) {
      dispatch(attempt.step + 1, "dispatch");
    } else {
      task = "completed";
      events.push({ kind: "completed", step: attempt.step });
    }
  }

  if (supervised && lane.task === "compensating") {
    const index = steps.map(({ status }) => status).lastIndexOf("done");
    if (index >= 0) {
      steps[index] = { ...steps[index], status: "undone" };
      events.push({ kind: "compensate", step: index });
    }
    if (!steps.some(({ status }) => status === "done")) {
      task = "cancelled";
      events.push({ kind: "cancelled", step: index });
    }
  } else if (supervised && task === "running") {
    const index = steps.findIndex(({ status, deadline }) => status === "running" && deadline !== null && tick >= deadline);
    if (index >= 0 && steps[index].attempts - 1 < config.retries) {
      retries++;
      dispatch(index, "retry");
    } else if (index >= 0) {
      steps[index] = { ...steps[index], status: "failed", deadline: null };
      task = "compensating";
      events.push({ kind: "giveUp", step: index });
    }
  }

  return {
    steps: steps.map((step, index) => ({ ...step, agent: agentOf(step, attempts.filter(attempt => attempt.step === index).at(-1)) })),
    task,
    charges,
    retries,
    events,
    log: [...lane.log, ...events.map(event => ({ ...event, tick }))],
    attempts,
  };
}

function emptyLane(): Lane {
  const step: StepView = { status: "waiting", attempts: 0, deadline: null, agent: "idle" };
  return { steps: Array.from({ length: stepCount }, () => step), task: "running", charges: 0, retries: 0, events: [], log: [], attempts: [] };
}

export const supervisorModel: StepModel<SupervisorConfig, SupervisorState> = {
  initial: () => ({ step: 0, doneAt: null, baseline: emptyLane(), supervised: emptyLane() }),
  advance(previous, config) {
    const step = previous.step + 1;
    const supervised = advanceLane(previous.supervised, step, config, true);
    return {
      step,
      doneAt: previous.doneAt ?? (isTerminal(supervised.task) ? step : null),
      baseline: advanceLane(previous.baseline, step, config, false),
      supervised,
    };
  },
  // Let the unsupervised lane run a few more steps so a stuck task is visibly stuck.
  isComplete: state => state.doneAt !== null && state.step >= state.doneAt + 3,
};
