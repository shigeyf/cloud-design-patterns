import type { Language } from "../../app/language";
import { messageCount } from "./model";
import type { ConvoyBaseline, ConvoyScenario, ConvoySettings, ConvoyState } from "./model";

export type ConvoyText = Record<
  "scenario" | "baselineSelect" | "purpose" | "sessionsTitle" | "queue" | "sessionQueue" | "observationTitle" | "legend" |
  "dispatching" | "settling" | "violations" | "completed" | "finishedAt" | "utilization" | "progress" | "duplicates" |
  "consumers" | "noValue" | "virtualNote" | "restarting" | "idleConsumer",
  string
> & {
  scenarios: Record<ConvoyScenario, string>;
  baselines: Record<ConvoyBaseline, string>;
  fields: Record<keyof ConvoySettings, string>;
  stepNames: readonly [string, string, string];
  baselineTitle: Record<ConvoyBaseline, string>;
  baselineDescription: Record<ConvoyBaseline, string>;
  sessionsDescription: (consumers: number) => string;
  traffic: (groups: number) => string;
  profile: (scenario: ConvoyScenario, settings: ConvoySettings) => string;
  lock: (group: string) => string;
  down: (left: number) => string;
  stepValue: (step: number) => string;
  observations: {
    idle: string;
    flowing: string;
    violation: (count: number, message: string) => string;
    slow: (baseline: ConvoyBaseline, message: string, group: string) => string;
    held: (message: string, group: string, left: number) => string;
    reprocessed: (message: string, group: string) => string;
    done: (baseline: ConvoyBaseline, violations: number, baselineStep: number, sessionsStep: number) => string;
  };
  summary: (state: ConvoyState) => string;
};

export const messageName = (text: ConvoyText, group: string, seq: number) => `${group}${seq + 1} ${text.stepNames[seq]}`;

const summaryParts = (state: ConvoyState) => {
  const total = state.baseline.done.length;
  return { total, base: state.baseline.done.filter(Boolean).length, sessions: state.sessions.done.filter(Boolean).length };
};

export const convoyCopy: Record<Language, ConvoyText> = {
  ja: {
    scenario: "シナリオ",
    baselineSelect: "セッションなしの比較対象",
    purpose: "注文ごとに「作成 → 支払い → 発送」の順で処理しなければならないメッセージが、複数の注文分、交互にキューへ届きます。順序が必要なのは同じ注文の中だけです。グループ（セッション ID）単位で順序を保つ処理と、そうでない処理を、同じメッセージで比べます。",
    sessionsTitle: "セッションあり（グループ単位で順序を保つ）",
    queue: "キュー",
    sessionQueue: "セッション対応キュー",
    observationTitle: "ここに注目",
    legend: "チップの英字は注文（セッション ID）、数字は順序です（1 作成、2 支払い、3 発送）。赤い枠は、前のメッセージの完了前に処理が始まった順序違反です。",
    dispatching: "キューから取り出す",
    settling: "処理を完了する",
    violations: "順序違反（前の完了前に開始）",
    completed: "完了",
    finishedAt: "全件の完了",
    utilization: "コンシューマー稼働率",
    progress: "グループ別の完了数",
    duplicates: "再処理（重複配信）",
    consumers: "コンシューマー数",
    noValue: "—",
    virtualNote: "ステップ数・件数・コンシューマー数はすべて仮想値で、Azure の実測値ではありません。",
    restarting: "再起動中",
    idleConsumer: "待機",
    scenarios: {
      interleaved: "注文が交互に到着",
      slowMessage: "1 つのメッセージが遅い",
      consumerFailure: "コンシューマーが途中で停止",
    },
    baselines: {
      competing: "競合コンシューマー（順序の保証なし）",
      single: "単一コンシューマー（全体で 1 本）",
    },
    fields: {
      groups: "グループ数（注文の数）",
      consumers: "コンシューマー数",
      problemSteps: "問題の長さ（遅いメッセージの処理時間／ロック期限、ステップ）",
    },
    stepNames: ["作成", "支払い", "発送"],
    baselineTitle: {
      competing: "セッションなし（競合コンシューマー）",
      single: "セッションなし（単一コンシューマー）",
    },
    baselineDescription: {
      competing: "どのコンシューマーも次のメッセージを取るため、同じ注文のメッセージが別々のコンシューマーで同時に動き、順序が崩れます。",
      single: "1 つのコンシューマーがすべてを順番に処理します。順序は保てますが、遅いメッセージや障害で全グループが待たされます。",
    },
    sessionsDescription: consumers => `セッション ID（グループ）をロックしたコンシューマー 1 つだけが、そのグループを順番に処理します。別のグループは別のコンシューマーが並列に処理します（コンシューマー ${consumers} 個）。`,
    traffic: groups => `${groups} 件の注文 × 3 メッセージ = ${messageCount(groups)} 件が、注文を交互にしてキューに並んでいます。`,
    profile: (scenario, { problemSteps }) => scenario === "interleaved"
      ? "すべてのメッセージの処理に 2 ステップかかります。"
      : scenario === "slowMessage"
        ? `注文 A の「支払い」（A2）だけ ${problemSteps} ステップかかります。ほかは 2 ステップです。`
        : `A2 を処理したコンシューマーが、完了を報告する前に停止します。メッセージのロックは ${problemSteps} ステップ後に切れます。`,
    lock: group => `ロック ${group}`,
    down: left => left > 0 ? `停止中・あと ${left}` : "再起動中",
    stepValue: step => `ステップ ${step}`,
    observations: {
      idle: "「再生」か「1ステップ」から始めてください。順序が必要なのは同じ注文の中だけです。左はそれを守れない（または遅い）処理、右はセッションでグループ単位に順序を保つ処理です。",
      flowing: "右では、各グループを常に 1 つのコンシューマーだけが順番に処理し、別のグループは別のコンシューマーが並列に処理します。順序を保つ単位は「グループ」だけで、全体を直列にする必要はありません。",
      violation: (count, message) => `左では「${message}」の処理が、同じ注文の前のメッセージの完了前に始まりました（順序違反 ${count} 件）。「発送」が「支払い」より先に処理されると業務エラーになります。右は違反 0 件です。`,
      slow: (baseline, message, group) => baseline === "single"
        ? `「${message}」の処理が遅くなっています。右で待たされるのは注文 ${group} だけで、ほかの注文は進みます。左の単一コンシューマーでは、後ろのすべてのメッセージが待たされます。`
        : `「${message}」の処理が遅くなっています。右で待たされるのは注文 ${group} だけです。左は待たせない代わりに、${group} の後続メッセージが先に始まって順序が崩れます。`,
      held: (message, group, left) => `コンシューマーが「${message}」を処理した後、完了を報告する前に停止しました。ロックが切れるまであと ${left} ステップ、セッション ${group} は誰も取れません。ほかのグループは並列に進みます。`,
      reprocessed: (message, group) => `ロックが切れ、別のコンシューマーがセッション ${group} を引き継ぎました。「${message}」は処理済みですが完了が記録されていないため、もう一度処理されます（少なくとも 1 回の配信）。処理は冪等にします。順序は保たれます。`,
      done: (baseline, violations, baselineStep, sessionsStep) => baseline === "single"
        ? `全件が終わりました。セッションなし（単一）：ステップ ${baselineStep}、違反 ${violations} 件。セッションあり：ステップ ${sessionsStep}、違反 0 件。順序を保ったまま、グループ間は並列に進められます。`
        : `全件が終わりました。セッションなし（競合）：ステップ ${baselineStep}、違反 ${violations} 件。セッションあり：ステップ ${sessionsStep}、違反 0 件。競合コンシューマーは速くても、グループ内の順序を守れません。順序を保証できるのはセッションです。`,
    },
    summary: state => {
      const { total, base, sessions } = summaryParts(state);
      return `ステップ ${state.step}：セッションなし ${base} / ${total} 件完了・違反 ${state.baseline.violations} 件、セッションあり ${sessions} / ${total} 件完了・違反 ${state.sessions.violations} 件`;
    },
  },
  en: {
    scenario: "Scenario",
    baselineSelect: "Comparison without sessions",
    purpose: "Messages for each order must be processed as Create → Pay → Ship, and the messages of several orders arrive interleaved on one queue. Order matters only within the same order. Compare processing that keeps order per group (session ID) with processing that does not, using the same messages.",
    sessionsTitle: "With sessions (order kept per group)",
    queue: "Queue",
    sessionQueue: "Session-enabled queue",
    observationTitle: "Key point",
    legend: "The letter on a chip is the order (session ID) and the number is its position: 1 Create, 2 Pay, 3 Ship. A red outline means processing started before the previous message of that order had completed, an order violation.",
    dispatching: "Taken from the queue",
    settling: "Completes processing",
    violations: "Order violations (started early)",
    completed: "Completed",
    finishedAt: "All finished",
    utilization: "Consumer utilization",
    progress: "Completed per group",
    duplicates: "Reprocessed (redelivered)",
    consumers: "Consumers",
    noValue: "—",
    virtualNote: "Steps, counts, and consumers are all virtual values, not Azure measurements.",
    restarting: "Restarting",
    idleConsumer: "Idle",
    scenarios: {
      interleaved: "Interleaved orders",
      slowMessage: "One message is slow",
      consumerFailure: "A consumer stops mid-session",
    },
    baselines: {
      competing: "Competing consumers (no ordering guarantee)",
      single: "Single consumer (one for everything)",
    },
    fields: {
      groups: "Groups (number of orders)",
      consumers: "Consumers",
      problemSteps: "Problem length (slow message time / lock expiry, steps)",
    },
    stepNames: ["Create", "Pay", "Ship"],
    baselineTitle: {
      competing: "Without sessions (competing consumers)",
      single: "Without sessions (single consumer)",
    },
    baselineDescription: {
      competing: "Any consumer takes the next message, so messages of the same order run on different consumers at the same time and order breaks.",
      single: "One consumer processes everything in sequence. Order is kept, but a slow message or a failure makes every group wait.",
    },
    sessionsDescription: consumers => `Only the one consumer that locked a session ID (group) processes that group, in order. Other groups run in parallel on other consumers (${consumers} consumers).`,
    traffic: groups => `${groups} orders × 3 messages = ${messageCount(groups)} messages are queued with the orders interleaved.`,
    profile: (scenario, { problemSteps }) => scenario === "interleaved"
      ? "Every message takes 2 steps to process."
      : scenario === "slowMessage"
        ? `Only order A's Pay message (A2) takes ${problemSteps} steps. Every other message takes 2.`
        : `The consumer that processes A2 stops before reporting completion. The message lock expires after ${problemSteps} steps.`,
    lock: group => `Lock ${group}`,
    down: left => left > 0 ? `Down · ${left} left` : "Restarting",
    stepValue: step => `Step ${step}`,
    observations: {
      idle: "Select Play or Next step. Order matters only within the same order. The left side either cannot keep it or is slow; the right side keeps order per group with sessions.",
      flowing: "On the right, exactly one consumer processes each group, in order, while other groups run in parallel on other consumers. Order is kept per group only, so you do not have to serialize everything.",
      violation: (count, message) => `On the left, processing of ${message} started before the previous message of the same order had completed (${count} order violations). If Ship is processed before Pay, that is a business error. The right side has none.`,
      slow: (baseline, message, group) => baseline === "single"
        ? `${message} is slow. On the right only order ${group} waits and the others keep going. With the single consumer on the left, every later message waits.`
        : `${message} is slow. On the right only order ${group} waits. The left does not wait, but later ${group} messages start early and break the order.`,
      held: (message, group, left) => `The consumer stopped after processing ${message} but before reporting completion. For ${left} more steps until the lock expires, nobody can take session ${group}. Other groups keep running in parallel.`,
      reprocessed: (message, group) => `The lock expired and another consumer took over session ${group}. ${message} was processed but its completion was never recorded, so it is processed again (at-least-once delivery). Make processing idempotent. Order is preserved.`,
      done: (baseline, violations, baselineStep, sessionsStep) => baseline === "single"
        ? `All messages are done. Without sessions (single): step ${baselineStep}, ${violations} violations. With sessions: step ${sessionsStep}, 0 violations. Order is kept while groups run in parallel.`
        : `All messages are done. Without sessions (competing): step ${baselineStep}, ${violations} violations. With sessions: step ${sessionsStep}, 0 violations. Competing consumers can be fast but cannot keep order within a group. Only sessions guarantee it.`,
    },
    summary: state => {
      const { total, base, sessions } = summaryParts(state);
      return `Step ${state.step}: without sessions ${base} of ${total} done, ${state.baseline.violations} violations; with sessions ${sessions} of ${total} done, ${state.sessions.violations} violations`;
    },
  },
};
