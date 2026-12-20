import type { Language } from "../../app/language";
import { crashStep, outageStart } from "./model";
import type { BridgeConfig, BridgeScenario, BridgeSettings, BridgeState } from "./model";

type Context = { state: BridgeState; config: BridgeConfig };

export type ObservationKey =
  | "idle" | "normalRunning" | "normalDone" | "malformedWaiting" | "malformedIsolated"
  | "outageBefore" | "outageDown" | "outageDraining" | "crashBefore" | "crashDown" | "crashRedelivered";

export type BridgeText = Record<
  | "scenario" | "purpose" | "assumption" | "direct" | "directDescription" | "bridge" | "bridgeDescription"
  | "sender" | "receiver" | "broker" | "bridgeBox" | "converts" | "destination" | "json" | "xml" | "xmlMismatch" | "unreadable" | "deadLetter"
  | "down" | "restarting" | "legendSend" | "legendRetry" | "legendBad" | "legendReject"
  | "delivered" | "undeliverable" | "deadLettered" | "duplicates" | "pending" | "delay" | "changed" | "noDelay" | "observationTitle",
  string
> & {
  scenarios: Record<BridgeScenario, string>;
  fields: Record<keyof BridgeSettings, string>;
  profile: Record<BridgeScenario, (settings: BridgeSettings) => string>;
  waiting: (count: number) => string;
  steps: (value: number) => string;
  observations: Record<ObservationKey, (context: Context) => string>;
  summary: (state: BridgeState) => string;
};

const jaNumber = (value: number) => new Intl.NumberFormat("ja", { maximumFractionDigits: 1 }).format(value);
const enNumber = (value: number) => new Intl.NumberFormat("en", { maximumFractionDigits: 1 }).format(value);

const average = ({ bridge }: BridgeState) => bridge.totalDelay / Math.max(1, bridge.delivered);
const outageRange = ({ settings }: BridgeConfig) => `${outageStart}–${outageStart + settings.outage - 1}`;

export const messagingBridgeCopy: Record<Language, BridgeText> = {
  ja: {
    scenario: "シナリオ",
    purpose: "レガシーなオンプレミスのブローカー（XML）から Azure Service Bus（JSON）へメッセージを送る業務を、直接つなぐ場合と、間にブリッジを置く場合で比べます。",
    assumption: "デモの仮定：メッセージは 1 ステップに 1 件届き、ブリッジは次のステップから 1 ステップに最大 2 件を読み取って転送します。ステップ数や件数は仮想値で、Azure の実測値ではありません。",
    scenarios: {
      normal: "通常の変換と転送",
      malformed: "壊れたメッセージが混ざる",
      outage: "宛先（Service Bus）が一時停止",
      crash: "ブリッジが転送後にクラッシュ",
    },
    fields: { messages: "メッセージ数", interval: "壊れたメッセージの間隔（n 件に 1 件）", outage: "障害の長さ（ステップ）" },
    profile: {
      normal: ({ messages }) => `メッセージ ${messages} 件。送信側は XML、宛先の Service Bus の受信側は JSON を前提にしています。`,
      malformed: ({ messages, interval }) =>
        `メッセージ ${messages} 件のうち ${interval} 件に 1 件（${interval} 件目、${interval * 2} 件目…）が壊れた XML です。`,
      outage: ({ messages, outage }) =>
        `メッセージ ${messages} 件。宛先はステップ ${outageStart}〜${outageStart + outage - 1} に停止します。ブリッジは転送に成功するまで元のメッセージを削除しません。`,
      crash: ({ messages, outage }) =>
        `メッセージ ${messages} 件。ステップ ${crashStep} に、ブリッジが宛先へ転送した直後、元のメッセージを完了する前にクラッシュし、再起動に ${outage} ステップかかります。`,
    },
    direct: "ブリッジなし：直接つなぐ",
    directDescription: "送信側はレガシーブローカーの XML でしか送れず、受信側は Service Bus の JSON しか読めません。どちらかを作り直さない限り届きません。",
    bridge: "ブリッジあり：受信して転送",
    bridgeDescription: "ブリッジが元のブローカーから受信し、形式を変換して Service Bus へ再発行します。転送に成功するまで、元のメッセージは削除しません。",
    sender: "送信側",
    receiver: "受信側",
    broker: "レガシーブローカー",
    xml: "XML",
    bridgeBox: "ブリッジ",
    converts: "XML → JSON",
    destination: "Service Bus",
    json: "JSON",
    xmlMismatch: "XML ≠ JSON",
    unreadable: "読めない",
    deadLetter: "ブリッジの DLQ",
    down: "停止中",
    restarting: "再起動中",
    waiting: count => `待機 ${count}`,
    legendSend: "転送",
    legendRetry: "再試行・再配信",
    legendBad: "変換できず DLQ へ",
    legendReject: "読めずに拒否",
    delivered: "配信済み",
    undeliverable: "読めずに届かず",
    deadLettered: "DLQ に隔離",
    duplicates: "重複して届いた",
    pending: "元のキューに残留",
    delay: "平均遅延",
    noDelay: "—",
    changed: "変更が必要なシステム",
    steps: value => `${jaNumber(value)} ステップ`,
    observationTitle: "ここに注目",
    observations: {
      idle: () => "「再生」か「1ステップ」から始めてください。左は XML のまま Service Bus に送ろうとして読めず、右はブリッジが形式を変換して転送します。",
      normalRunning: ({ state }) =>
        `左は ${state.direct.rejected} 件が読めずに拒否されました。右はブリッジが受信・変換・転送し、${state.bridge.delivered} 件を配信済みです。送信側も受信側も変更していません。`,
      normalDone: ({ state }) =>
        `右は ${state.bridge.delivered} 件すべてが届きました（平均遅延 ${jaNumber(average(state))} ステップ。ブリッジを 1 回経由する分です）。左は 0 件です。ブリッジを置けば、送信側も受信側も変更せずに両者を橋渡しできます。`,
      malformedWaiting: ({ config }) =>
        `${config.settings.interval} 件目が壊れた XML です。そこに届くまでは、右も通常どおり転送されます。`,
      malformedIsolated: ({ state }) =>
        `変換できない ${state.bridge.deadLettered} 件はブリッジの DLQ に隔離され、残りは止まらずに届いています（配信済み ${state.bridge.delivered} 件）。壊れた 1 件が全体を止めないのが要点です。DLQ のメッセージは、原因を調べて修正してから再処理します。`,
      outageBefore: ({ config }) =>
        `宛先はステップ ${outageRange(config)} に停止します。この間に、ブリッジが元のメッセージをどう扱うかを見てください。`,
      outageDown: ({ state }) =>
        `宛先が停止中です。ブリッジは転送に失敗しても元のメッセージを削除しないので、元のキューに ${state.bridge.pending} 件が残っています。失われたメッセージはありません。`,
      outageDraining: ({ state }) =>
        state.bridge.pending > 0
          ? `宛先が復旧し、ブリッジが溜まった分を転送しています（元のキューに ${state.bridge.pending} 件）。`
          : `宛先が復旧し、ブリッジが溜まった分を転送して追いつきました（配信済み ${state.bridge.delivered} 件、平均遅延 ${jaNumber(average(state))} ステップ）。元のキューが保持していたので、1 件も失われていません。`,
      crashBefore: () => `ステップ ${crashStep} にブリッジがクラッシュします。転送には成功しても、元のメッセージを完了する前に落ちると何が起きるかを見てください。`,
      crashDown: () =>
        "ブリッジは宛先へ転送した後、元のメッセージを完了する前にクラッシュしました。元のキューにまだ残っているため、再起動後にもう一度転送されます。",
      crashRedelivered: ({ state }) =>
        `再起動後に同じメッセージがもう一度転送され、重複が ${state.bridge.duplicates} 件届きました。at-least-once はメッセージを失わない代わりに重複しうるので、受信側は冪等に処理するか、Service Bus の重複検出を使います。`,
    },
    summary: ({ step, direct, bridge }) =>
      `ステップ ${step}。ブリッジなしは配信 0 件、読めずに届かず ${direct.rejected} 件。ブリッジありは配信 ${bridge.delivered} 件、DLQ に隔離 ${bridge.deadLettered} 件、重複 ${bridge.duplicates} 件、元のキューに残留 ${bridge.pending} 件。`,
  },
  en: {
    scenario: "Scenario",
    purpose: "Send messages from a legacy on-premises broker (XML) to Azure Service Bus (JSON), either by connecting them directly or by putting a bridge in between.",
    assumption: "Demo assumptions: one message arrives per step, and from the next step the bridge reads up to 2 messages per step and forwards them. Steps and counts are simulated, not Azure measurements.",
    scenarios: {
      normal: "Normal translation and forwarding",
      malformed: "Malformed messages mixed in",
      outage: "Destination (Service Bus) goes down",
      crash: "Bridge crashes after forwarding",
    },
    fields: { messages: "Messages", interval: "Malformed message interval (1 in n)", outage: "Failure length (steps)" },
    profile: {
      normal: ({ messages }) => `${messages} messages. The sender uses XML, and the receiver on Service Bus expects JSON.`,
      malformed: ({ messages, interval }) =>
        `Of ${messages} messages, 1 in ${interval} (message ${interval}, ${interval * 2}, ...) is malformed XML.`,
      outage: ({ messages, outage }) =>
        `${messages} messages. The destination is down during steps ${outageStart}–${outageStart + outage - 1}. The bridge does not delete a source message until forwarding succeeds.`,
      crash: ({ messages, outage }) =>
        `${messages} messages. At step ${crashStep} the bridge crashes right after forwarding to the destination but before completing the source message, and takes ${outage} steps to restart.`,
    },
    direct: "Without a bridge: connect directly",
    directDescription: "The sender can only send XML to the legacy broker, and the receiver can only read JSON from Service Bus. Nothing arrives unless one side is rebuilt.",
    bridge: "With a bridge: receive and forward",
    bridgeDescription: "The bridge receives from the source broker, converts the format, and republishes to Service Bus. A source message is not deleted until forwarding succeeds.",
    sender: "Sender",
    receiver: "Receiver",
    broker: "Legacy broker",
    xml: "XML",
    bridgeBox: "Bridge",
    converts: "XML → JSON",
    destination: "Service Bus",
    json: "JSON",
    xmlMismatch: "XML ≠ JSON",
    unreadable: "Unreadable",
    deadLetter: "Bridge DLQ",
    down: "Down",
    restarting: "Restarting",
    waiting: count => `Waiting ${count}`,
    legendSend: "Forwarded",
    legendRetry: "Retry / redelivery",
    legendBad: "Cannot convert, to DLQ",
    legendReject: "Rejected as unreadable",
    delivered: "Delivered",
    undeliverable: "Unreadable, not delivered",
    deadLettered: "Isolated in DLQ",
    duplicates: "Duplicates received",
    pending: "Left in source queue",
    delay: "Average delay",
    noDelay: "—",
    changed: "Systems that must change",
    steps: value => `${enNumber(value)} ${value === 1 ? "step" : "steps"}`,
    observationTitle: "What to watch",
    observations: {
      idle: () => "Start with Play or Next step. On the left, XML is sent toward Service Bus and cannot be read; on the right, the bridge converts the format and forwards it.",
      normalRunning: ({ state }) =>
        `On the left, ${state.direct.rejected} messages were rejected as unreadable. On the right, the bridge receives, converts, and forwards them: ${state.bridge.delivered} delivered so far. Neither the sender nor the receiver was changed.`,
      normalDone: ({ state }) =>
        `On the right, all ${state.bridge.delivered} messages arrived (average delay ${enNumber(average(state))} steps, the cost of one hop through the bridge). The left delivered none. With a bridge, the two systems connect without changing either the sender or the receiver.`,
      malformedWaiting: ({ config }) =>
        `Message ${config.settings.interval} is malformed XML. Until it arrives, the right lane forwards normally.`,
      malformedIsolated: ({ state }) =>
        `${state.bridge.deadLettered} message(s) that cannot be converted are isolated in the bridge's DLQ while the rest keep arriving (${state.bridge.delivered} delivered). One bad message does not stop the flow. Investigate and fix DLQ messages, then reprocess them.`,
      outageBefore: ({ config }) =>
        `The destination goes down during steps ${outageRange(config)}. Watch what the bridge does with the source messages meanwhile.`,
      outageDown: ({ state }) =>
        `The destination is down. Because the bridge does not delete a source message when forwarding fails, ${state.bridge.pending} message(s) stay in the source queue. Nothing is lost.`,
      outageDraining: ({ state }) =>
        state.bridge.pending > 0
          ? `The destination recovered and the bridge is forwarding the backlog (${state.bridge.pending} left in the source queue).`
          : `The destination recovered and the bridge caught up on the backlog (${state.bridge.delivered} delivered, average delay ${enNumber(average(state))} steps). The source queue kept every message, so none was lost.`,
      crashBefore: () => `The bridge crashes at step ${crashStep}. Watch what happens when it fails after forwarding but before completing the source message.`,
      crashDown: () =>
        "The bridge crashed after forwarding to the destination but before completing the source message. The message is still in the source queue, so it will be forwarded again after the restart.",
      crashRedelivered: ({ state }) =>
        `After the restart the same message was forwarded again, so ${state.bridge.duplicates} duplicate(s) arrived. At-least-once delivery avoids loss but allows duplicates, so make the receiver idempotent or use Service Bus duplicate detection.`,
    },
    summary: ({ step, direct, bridge }) =>
      `Step ${step}. Without a bridge: 0 delivered, ${direct.rejected} unreadable. With a bridge: ${bridge.delivered} delivered, ${bridge.deadLettered} isolated in the DLQ, ${bridge.duplicates} duplicates, ${bridge.pending} left in the source queue.`,
  },
};
