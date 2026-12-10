import type { StepModel } from "../../simulation/useSimulation";

export type ReplyScenario = "success" | "failure";
export type ReplySettings = { processing: number; timeout: number; interval: number };
export type ReplyConfig = { scenario: ReplyScenario; settings: Readonly<ReplySettings> };

export const defaultReplySettings: Readonly<ReplySettings> = { processing: 6, timeout: 4, interval: 2 };

// The request is sent at step 1, so the work finishes at step 1 + processing.
export const sendStep = 1;
export const finishStep = ({ settings }: ReplyConfig) => sendStep + settings.processing;
export const timeoutStep = ({ settings }: ReplyConfig) => sendStep + settings.timeout;
// Wide enough for the latest possible poll, so both lanes can share one time axis.
export const horizon = ({ settings }: ReplyConfig) => sendStep + settings.processing + settings.interval;

export type SyncLogKind = "send" | "response" | "failure" | "timeout" | "orphan";
export type AsyncLogKind = "accepted" | "running" | "done" | "failed";
export type SyncState = {
  status: "idle" | "waiting" | "done" | "failed" | "timedOut";
  endedAt: number | null;
  log: readonly { step: number; kind: SyncLogKind }[];
  requests: number;
};
export type AsyncState = {
  status: "idle" | "polling" | "done" | "failed";
  knownAt: number | null;
  log: readonly { step: number; kind: AsyncLogKind }[];
  requests: number;
  pollSteps: readonly number[];
};
export type ReplyState = { step: number; working: boolean; finished: boolean; sync: SyncState; async: AsyncState };

export const syncHeld = (state: SyncState, step: number) => state.status === "idle" ? 0 : (state.endedAt ?? step) - sendStep;
export const isPollStep = (step: number, interval: number) => step > sendStep && (step - sendStep) % interval === 0;

const emptySync = (): SyncState => ({ status: "idle", endedAt: null, log: [], requests: 0 });
const emptyAsync = (): AsyncState => ({ status: "idle", knownAt: null, log: [], requests: 0, pollSteps: [] });

function stepSync(previous: SyncState, step: number, config: ReplyConfig): SyncState {
  const finish = finishStep(config);
  const timeout = timeoutStep(config);
  const failing = config.scenario === "failure";
  if (step === sendStep) return { ...previous, status: "waiting", log: [{ step, kind: "send" }], requests: 1 };
  if (previous.status === "waiting") {
    if (finish <= timeout && step === finish) {
      const kind = failing ? "failure" : "response";
      return { ...previous, status: failing ? "failed" : "done", endedAt: step, log: [...previous.log, { step, kind }] };
    }
    if (finish > timeout && step === timeout) return { ...previous, status: "timedOut", endedAt: step, log: [...previous.log, { step, kind: "timeout" }] };
  }
  if (previous.status === "timedOut" && step === finish) return { ...previous, log: [...previous.log, { step, kind: "orphan" }] };
  return previous;
}

function stepAsync(previous: AsyncState, step: number, config: ReplyConfig): AsyncState {
  if (step === sendStep) return { ...previous, status: "polling", log: [{ step, kind: "accepted" }], requests: 1 };
  if (previous.status !== "polling" || !isPollStep(step, config.settings.interval)) return previous;
  const finished = step >= finishStep(config);
  const kind: AsyncLogKind = !finished ? "running" : config.scenario === "success" ? "done" : "failed";
  return {
    status: finished ? (kind === "done" ? "done" : "failed") : "polling",
    knownAt: finished ? step : null,
    log: [...previous.log, { step, kind }],
    requests: previous.requests + 1,
    pollSteps: [...previous.pollSteps, step],
  };
}

export const replyModel: StepModel<ReplyConfig, ReplyState> = {
  initial: () => ({ step: 0, working: false, finished: false, sync: emptySync(), async: emptyAsync() }),
  isComplete: ({ finished, sync, async }) => finished && async.knownAt !== null && sync.status !== "waiting",
  advance(previous, config) {
    const step = previous.step + 1;
    const finish = finishStep(config);
    return {
      step,
      working: step >= sendStep && step < finish,
      finished: step >= finish,
      sync: stepSync(previous.sync, step, config),
      async: stepAsync(previous.async, step, config),
    };
  },
};
