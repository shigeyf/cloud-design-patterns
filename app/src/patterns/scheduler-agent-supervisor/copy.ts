import type { Language } from "../../app/language";
import { chargeStep } from "./model";
import type { AgentState, LogEntry, Scenario, StepStatus, SupervisorConfig, SupervisorState, TaskStatus } from "./model";

export type Observation = "start" | "progress" | "waiting" | "retry" | "ignored" | "giveUp" | "compensate" | "summary";
type Context = {
  scenario: Scenario;
  deadline: number | null;
  retried: number;
  maxRetries: number;
  charges: readonly [baseline: number, supervised: number];
  stuck: string | null;
  outcome: TaskStatus;
};
type Names = readonly [string, string, string];

export type SupervisorCopy = {
  scenarioLabel: string;
  scenarios: Record<Scenario, readonly [name: string, description: string]>;
  fields: Record<"timeout" | "retries", string>;
  purpose: string;
  settingsNote: string;
  steps: Names;
  lanes: Record<"baseline" | "supervised", readonly [title: string, description: string]>;
  status: Record<StepStatus, string>;
  agentStates: Record<AgentState, string>;
  taskStates: Record<TaskStatus, string>;
  taskLabel: string;
  scheduler: string;
  store: string;
  agent: string;
  supervisor: { title: string; watching: string; deadline: (step: number) => string; retries: (used: number, max: number) => string };
  stepMeta: (attempts: number, deadline: number | null) => string;
  stepLine: (name: string, status: string, attempts: number, agent: string | null) => string;
  metrics: readonly [done: string, retries: string, charges: string];
  log: string;
  logNone: string;
  event: (entry: LogEntry, names: Names) => string;
  observation: string;
  observations: Record<Observation, (context: Context) => string>;
  announce: (step: number) => string;
};

export function observe(state: SupervisorState): Observation {
  const kinds = state.supervised.events.map(({ kind }) => kind);
  if (state.step === 0) return "start";
  if (kinds.includes("giveUp")) return "giveUp";
  if (kinds.includes("retry")) return "retry";
  if (kinds.includes("ignored")) return "ignored";
  if (state.supervised.task === "completed" || state.supervised.task === "cancelled") return "summary";
  if (state.supervised.task === "compensating") return "compensate";
  const agents = state.supervised.steps.map(({ agent }) => agent);
  return agents.includes("crashed") || agents.includes("slow") ? "waiting" : "progress";
}

export function observationContext(state: SupervisorState, config: SupervisorConfig, names: Names): Context {
  const stuck = state.baseline.steps.findIndex(({ status }) => status !== "done");
  return {
    scenario: config.scenario,
    deadline: state.supervised.steps[chargeStep].deadline,
    retried: state.supervised.retries,
    maxRetries: config.retries,
    charges: [state.baseline.charges, state.supervised.charges],
    stuck: stuck < 0 ? null : names[stuck],
    outcome: state.supervised.task,
  };
}

export const supervisorCopy = {
  ja: {
    scenarioLabel: "障害のシナリオ",
    scenarios: {
      transient: ["一時的な障害（再試行で回復）", "支払いの依頼に、エージェントが最初の 2 回は応答せず、3 回目に成功します。"],
      permanent: ["回復しない障害（取り消して終了）", "支払いのエージェントが何度依頼しても応答しません。"],
      slow: ["遅い応答（冪等でない処理）", "1 回目の支払いは期限を過ぎてから完了します。再試行された支払いも実行されます。"],
      idempotent: ["遅い応答（冪等な処理）", "上と同じ遅れですが、再試行は同じ識別子を使い、支払いは 1 回しか実行されません。"],
    },
    fields: { timeout: "完了期限（ステップ）", retries: "再試行の上限（回）" },
    purpose: "注文処理（在庫確保 → 支払い → 注文確定）に同じ障害を与えます。左は依頼を送って返事を待つだけの構成、右は Scheduler が状態を状態ストアに記録し、Supervisor が期限切れを検知して回復させる構成です。",
    settingsNote: "デモの前提: エージェントは通常 1 ステップで応答します。Supervisor は毎ステップ状態ストアを確認します。",
    steps: ["在庫確保", "支払い", "注文確定"],
    lanes: {
      baseline: ["監督なし（投げっぱなし）", "Scheduler は依頼を送って返事を待つだけです。期限も再試行も記録もないので、応答が来なければ止まったままです。"],
      supervised: ["Scheduler Agent Supervisor", "状態と完了期限を状態ストアに記録します。期限切れの実行中ステップを Supervisor が見つけ、再試行か取り消しを依頼します。"],
    },
    status: { waiting: "未開始", running: "実行中", done: "完了", failed: "失敗", undone: "取り消し済み" },
    agentStates: { idle: "待機", working: "処理中", crashed: "応答なし", slow: "処理が遅れている" },
    taskStates: { running: "実行中", completed: "完了", compensating: "取り消し中", cancelled: "取り消し済み" },
    taskLabel: "タスク",
    scheduler: "Scheduler",
    store: "状態ストア",
    agent: "エージェント",
    supervisor: {
      title: "Supervisor",
      watching: "監視中",
      deadline: step => `期限: ステップ ${step}`,
      retries: (used, max) => `再試行 ${used} / ${max}`,
    },
    stepMeta: (attempts, deadline) => attempts === 0 ? "" : deadline === null ? `試行 ${attempts} 回` : `試行 ${attempts}・期限 ${deadline}`,
    stepLine: (name, status, attempts, agent) =>
      `${name}: ${status}。${attempts > 0 ? `試行 ${attempts} 回。` : ""}${agent ? `エージェントは${agent}。` : ""}`,
    metrics: ["完了したステップ", "再試行", "課金の回数"],
    log: "ステップごとの出来事",
    logNone: "まだ何も起きていません。",
    event: ({ kind, tick, step, count, deadline }, names) => {
      const name = names[step];
      const text = {
        dispatch: `「${name}」を依頼${deadline == null ? "" : `（期限: ステップ ${deadline}）`}`,
        retry: `期限切れを検知し、「${name}」を再試行（${count} 回目、期限: ステップ ${deadline}）`,
        response: `「${name}」の完了を受信`,
        ignored: `「${name}」の遅れた応答を無視`,
        giveUp: `再試行の上限に達し、「${name}」を失敗にした`,
        compensate: `「${name}」を取り消した`,
        completed: "すべてのステップが完了",
        cancelled: "タスクを取り消した",
      }[kind];
      return `ステップ ${tick}: ${text}`;
    },
    observation: "観察",
    observations: {
      start: () => "再生するか 1 ステップ進めてください。支払いのエージェントで問題が起きます。",
      progress: () => "依頼は順調に進んでいます。右では、Scheduler が各ステップの状態と完了期限を状態ストアに記録しています。",
      waiting: ({ deadline }) => `支払いのエージェントが応答していません。左は返事を待ち続けます。右の Supervisor は、期限（${deadline === null ? "—" : `ステップ ${deadline}`}）を過ぎても実行中のままの記録を探します。`,
      retry: ({ retried, maxRetries }) => `期限が切れたので、Supervisor が Scheduler に再試行を依頼しました（${retried} 回目 / 上限 ${maxRetries} 回）。再試行は同じ処理を繰り返すので、ステップは冪等である必要があります。`,
      ignored: ({ scenario, retried }) => `遅れて届いた応答を無視しました。エージェントは遅れても課金を実行しています。${retried === 0
        ? "再試行がないので、課金されたのに注文は取り消される恐れがあります。"
        : scenario === "idempotent" ? "同じ識別子の再試行は重複排除され、課金は 1 回のままです。" : "再試行と合わせて課金が 2 回になります。"}`,
      giveUp: ({ maxRetries }) => `再試行の上限（${maxRetries} 回）に達しました。Supervisor は失敗を記録し、完了済みのステップを取り消す（補償する）よう求めます。`,
      compensate: () => "完了済みのステップを、完了した順と逆に取り消しています（補償トランザクション）。",
      summary: ({ scenario, retried, charges, stuck, outcome }) => {
        const left = stuck ? `左は「${stuck}」で止まったままです。` : "左は遅れを待って完了しました。";
        const right = outcome === "completed" ? `右は再試行 ${retried} 回で完了しました。` : "右は失敗を確定し、完了済みのステップを取り消しました。";
        const lesson = charges[1] > 1
          ? "課金が重複しました。再試行する処理は冪等にします。"
          : scenario === "idempotent" ? "識別子で重複を排除したため、課金は 1 回でした。" : "";
        return `結果: ${left}${right}課金は左 ${charges[0]} 回、右 ${charges[1]} 回です。${lesson}`;
      },
    },
    announce: step => `ステップ ${step} が完了しました。`,
  },
  en: {
    scenarioLabel: "Failure scenario",
    scenarios: {
      transient: ["Transient fault (recovers on retry)", "The payment agent does not respond to the first 2 requests, then succeeds on the third."],
      permanent: ["Permanent fault (undo and stop)", "The payment agent never responds, however often it is asked."],
      slow: ["Slow response (non-idempotent step)", "The first payment completes after its deadline. The retried payment also runs."],
      idempotent: ["Slow response (idempotent step)", "The same delay, but the retry reuses the same identifier, so the payment runs only once."],
    },
    fields: { timeout: "Complete-by time (steps)", retries: "Retry limit (times)" },
    purpose: "The same failure hits an order process (reserve stock → charge payment → confirm). On the left, the requester only sends and waits. On the right, the Scheduler records state in a state store and the Supervisor finds expired steps and arranges recovery.",
    settingsNote: "Demo assumptions: an agent normally answers within 1 step, and the Supervisor scans the state store every step.",
    steps: ["Reserve", "Charge", "Confirm"],
    lanes: {
      baseline: ["No supervision (fire and forget)", "The Scheduler sends a request and waits. With no deadline, retry or record, a missing response leaves the task stuck."],
      supervised: ["Scheduler Agent Supervisor", "State and complete-by times are recorded in a state store. The Supervisor finds running steps past their deadline and requests a retry or an undo."],
    },
    status: { waiting: "Not started", running: "Running", done: "Completed", failed: "Failed", undone: "Undone" },
    agentStates: { idle: "Idle", working: "Working", crashed: "Not responding", slow: "Working slowly" },
    taskStates: { running: "Running", completed: "Completed", compensating: "Undoing", cancelled: "Undone" },
    taskLabel: "Task",
    scheduler: "Scheduler",
    store: "State store",
    agent: "Agent",
    supervisor: {
      title: "Supervisor",
      watching: "Watching",
      deadline: step => `Complete by: step ${step}`,
      retries: (used, max) => `Retries ${used} / ${max}`,
    },
    stepMeta: (attempts, deadline) => attempts === 0 ? "" : deadline === null ? `Try ${attempts}` : `Try ${attempts} · by ${deadline}`,
    stepLine: (name, status, attempts, agent) =>
      `${name}: ${status}. ${attempts > 0 ? `Attempt ${attempts}. ` : ""}${agent ? `The agent is ${agent.toLowerCase()}. ` : ""}`.trim(),
    metrics: ["Completed steps", "Retries", "Charges made"],
    log: "What happened, step by step",
    logNone: "Nothing has happened yet.",
    event: ({ kind, tick, step, count, deadline }, names) => {
      const name = names[step];
      const text = {
        dispatch: `Requested "${name}"${deadline == null ? "" : ` (complete by step ${deadline})`}`,
        retry: `Deadline missed, retried "${name}" (retry ${count}, complete by step ${deadline})`,
        response: `Received completion of "${name}"`,
        ignored: `Ignored the late response for "${name}"`,
        giveUp: `Retry limit reached, marked "${name}" as failed`,
        compensate: `Undid "${name}"`,
        completed: "All steps completed",
        cancelled: "Task undone",
      }[kind];
      return `Step ${tick}: ${text}`;
    },
    observation: "Observation",
    observations: {
      start: () => "Play or advance one step. The payment agent will run into trouble.",
      progress: () => "Requests are progressing. On the right, the Scheduler records each step's state and complete-by time in the state store.",
      waiting: ({ deadline }) => `The payment agent is not responding. The left side keeps waiting. On the right, the Supervisor looks for records still running after their deadline (${deadline === null ? "—" : `step ${deadline}`}).`,
      retry: ({ retried, maxRetries }) => `The deadline passed, so the Supervisor asked the Scheduler to retry (retry ${retried} of ${maxRetries}). A retry repeats the work, so the step must be idempotent.`,
      ignored: ({ scenario, retried }) => `The late response was ignored. The agent still performed the charge. ${retried === 0
        ? "With no retry, the customer may be charged for an order that gets undone."
        : scenario === "idempotent" ? "The retry with the same identifier was de-duplicated, so the charge count stays at 1." : "Together with the retry, the customer is charged twice."}`,
      giveUp: ({ maxRetries }) => `The retry limit (${maxRetries}) was reached. The Supervisor records the failure and asks for the completed steps to be undone (compensated).`,
      compensate: () => "The completed steps are being undone in the reverse of the order they finished (compensating transaction).",
      summary: ({ scenario, retried, charges, stuck, outcome }) => {
        const left = stuck ? `The left side is still stuck at "${stuck}". ` : "The left side waited out the delay and completed. ";
        const right = outcome === "completed" ? `The right side completed after ${retried} ${retried === 1 ? "retry" : "retries"}. ` : "The right side confirmed the failure and undid the completed steps. ";
        const lesson = charges[1] > 1
          ? " The charge was duplicated: steps that are retried must be idempotent."
          : scenario === "idempotent" ? " De-duplication by identifier kept it to one charge." : "";
        return `Result: ${left}${right}Charges: ${charges[0]} on the left, ${charges[1]} on the right.${lesson}`;
      },
    },
    announce: step => `Step ${step} complete.`,
  },
} satisfies Record<Language, SupervisorCopy>;
