import type { StepModel } from "../../simulation/useSimulation";

export type FailAt = "hotel" | "car";
export type Fault = "rejected" | "lost";
export type CompensationConfig = { failAt: FailAt; fault: Fault; failures: number; retryLimit: number };
export const defaultCompensationConfig: CompensationConfig = { failAt: "car", fault: "rejected", failures: 2, retryLimit: 4 };

export const steps = ["flight", "hotel", "email", "car"] as const;
export type StepId = (typeof steps)[number];
export type Lane = "naive" | "safe";
export type Status = "idle" | "booked" | "failed" | "cancelled" | "corrected";

/** A sent email cannot be unsent, so it needs a semantic fix; the airline's cancel call is the flaky one. */
export const irreversible: StepId = "email";
export const flaky: StepId = "flight";

export type Action =
  | { kind: "forward"; step: StepId; ok: boolean }
  | { kind: "undo"; step: StepId; attempt: number; result: "done" | "retry" | "gave-up" | "aborted"; applied: boolean; duplicate: boolean }
  | { kind: "idle" };

type Undo = Extract<Action, { kind: "undo" }>;

const forwardActions = (failAt: FailAt): Action[] => {
  const ran = steps.slice(0, steps.indexOf(failAt) + 1);
  return ran.map((step, index) => ({ kind: "forward", step, ok: index < ran.length - 1 }));
};

const completed = (failAt: FailAt) => steps.slice(0, steps.indexOf(failAt));

const done = (step: StepId): Undo => ({ kind: "undo", step, attempt: 1, result: "done", applied: true, duplicate: false });

/** Naive: bookings in booking order, one attempt each, stops at the first error. */
function naiveUndo({ failAt, fault, failures }: CompensationConfig): Undo[] {
  const undo: Undo[] = [];
  for (const step of completed(failAt)) {
    if (step === irreversible) {
      undo.push({ ...done(step), result: "aborted", applied: false });
      break;
    }
    if (step === flaky && failures > 0) {
      undo.push({ ...done(step), result: "aborted", applied: fault === "lost" });
      break;
    }
    undo.push(done(step));
  }
  return undo;
}

/** Compensating transaction: completed steps only, reverse order, retried with the same compensation id. */
function safeUndo({ failAt, fault, failures, retryLimit }: CompensationConfig): Undo[] {
  const undo: Undo[] = [];
  for (const step of [...completed(failAt)].reverse()) {
    if (step !== flaky || failures === 0) {
      undo.push(done(step));
      continue;
    }
    let applied = false;
    for (let attempt = 1; attempt <= retryLimit; attempt += 1) {
      const failing = attempt <= failures;
      const reached = fault === "lost" || !failing;
      const result = !failing ? "done" : attempt < retryLimit ? "retry" : "gave-up";
      undo.push({ kind: "undo", step, attempt, result, applied: reached && !applied, duplicate: reached && applied });
      applied ||= reached;
      if (result !== "retry") break;
    }
  }
  return undo;
}

export const scriptFor = (lane: Lane, config: CompensationConfig): readonly Action[] =>
  [...forwardActions(config.failAt), ...(lane === "naive" ? naiveUndo(config) : safeUndo(config))];

export type Item = { status: Status; calls: number; effects: number };
export type LaneState = { items: Record<StepId, Item>; alert: boolean; last: Action | null };
export type CompensationState = { step: number; total: number; naive: LaneState; safe: LaneState };

const emptyLane = (): LaneState => ({
  items: Object.fromEntries(steps.map(step => [step, { status: "idle", calls: 0, effects: 0 }])) as Record<StepId, Item>,
  alert: false, last: null,
});

export const leftovers = (lane: LaneState) => steps.filter(step => lane.items[step].status === "booked");
export const totals = (lane: LaneState) => ({
  calls: steps.reduce((sum, step) => sum + lane.items[step].calls, 0),
  effects: steps.reduce((sum, step) => sum + lane.items[step].effects, 0),
});

function apply(lane: LaneState, action: Action): LaneState {
  if (action.kind === "idle") return { ...lane, last: action };
  const item = lane.items[action.step];
  let next: Item;
  if (action.kind === "forward") {
    next = { ...item, status: action.ok ? "booked" : "failed" };
  } else {
    const status: Status = !action.applied ? item.status : action.step === irreversible ? "corrected" : "cancelled";
    next = { status, calls: item.calls + 1, effects: item.effects + Number(action.applied) };
  }
  return {
    items: { ...lane.items, [action.step]: next },
    alert: lane.alert || (action.kind === "undo" && action.result === "gave-up"),
    last: action,
  };
}

export type Verdict = "running" | "settled" | "unresolved";
export function verdict(lane: LaneState, finished: boolean): Verdict {
  if (!finished) return "running";
  return leftovers(lane).length === 0 && !lane.alert ? "settled" : "unresolved";
}

export const compensationModel: StepModel<CompensationConfig, CompensationState> = {
  initial: config => ({
    step: 0,
    total: Math.max(scriptFor("naive", config).length, scriptFor("safe", config).length),
    naive: emptyLane(), safe: emptyLane(),
  }),
  isComplete: state => state.step >= state.total,
  advance(previous, config) {
    if (previous.step >= previous.total) return previous;
    const idle: Action = { kind: "idle" };
    return {
      step: previous.step + 1,
      total: previous.total,
      naive: apply(previous.naive, scriptFor("naive", config)[previous.step] ?? idle),
      safe: apply(previous.safe, scriptFor("safe", config)[previous.step] ?? idle),
    };
  },
};
