import type { Language } from "../../app/language";
import { duplicateEffects, lostEvents } from "./model";
import type { Consumer, LastStep, OutboxConfig, OutboxState, Scenario, ScriptStep } from "./model";

export type OutboxText = {
  scenario: string;
  scenarios: Record<Scenario, [name: string, description: string]>;
  consumer: string;
  consumers: Record<Consumer, string>;
  keyPoint: string;
  scriptTitle: string;
  scriptHelp: string;
  event: (step: ScriptStep) => string;
  dualTitle: string;
  dualHint: string;
  outboxTitle: string;
  outboxHint: string;
  app: string;
  appRole: string;
  database: string;
  databaseRole: string;
  orders: (orders: readonly string[]) => string;
  outboxRow: (orders: readonly string[]) => string;
  sameTransaction: string;
  trafficLegend: string;
  relay: string;
  relayRole: string;
  broker: string;
  brokerRole: string;
  consumerNode: string;
  consumerRole: (consumer: Consumer) => string;
  processed: (orders: readonly string[]) => string;
  messages: (orders: readonly string[]) => string;
  crashed: string;
  unavailable: string;
  none: string;
  dualLinks: (last: LastStep | null) => [string, string, string];
  outboxLinks: (last: LastStep | null, pending: readonly number[]) => [string, string, string, string];
  inDatabase: string;
  downstream: string;
  lost: string;
  duplicates: string;
  observationTitle: string;
  summary: (state: OutboxState) => string;
  observation: (state: OutboxState, config: OutboxConfig) => string;
};

const list = (orders: readonly number[]) => orders.map(order => `#${order}`).join(", ");

export const outboxCopy = {
  ja: {
    scenario: "シナリオ",
    scenarios: {
      crash: ["コミット後にアプリがクラッシュ", "注文 #2 の DB コミット直後にアプリが落ちます。別々に送る方式ではメッセージが失われます。アウトボックスはレコードが同じトランザクションで保存済みなので、リレーが送ります。"],
      broker: ["ブローカーが一時的に利用不可", "注文 #2 と #3 の間、ブローカーが使えません。別々に送る方式は送信に失敗してそのまま失われます。アウトボックスは未送信のまま保持し、ステップ4の復旧後に送ります。"],
      duplicate: ["リレーが送信後・記録前にクラッシュ", "リレーが #2 を送った後、送信済みを記録する前に落ちます。再起動後に同じ #2 を再送するため、配送は「少なくとも1回」です。受信側の冪等性を切り替えて比べます。"],
    },
    consumer: "受信側",
    consumers: { plain: "冪等でない（届くたびに処理）", idempotent: "冪等（メッセージ ID で重複を無視）" },
    keyPoint: "状態の更新とメッセージ送信を別々に行うと、その間の障害で片方だけが反映されます。アウトボックスは、状態の変更と送信予定のメッセージを同じトランザクションで保存し、リレーが後から送るので、メッセージは失われません。代わりに配送は「少なくとも1回」で、受信側は重複に備えます。",
    scriptTitle: "操作の流れ",
    scriptHelp: "1ステップは、1件の注文と、そのあとのリレーの実行です。障害は各ステップに記載のとおり、両方のレーンに同じ条件で起こります。",
    event: ({ order, fault }) => order === null ? "ブローカーが復旧"
      : `注文 #${order}${fault === "app-crash" ? "（コミット後にアプリがクラッシュ）" : fault === "broker-down" ? "（ブローカー利用不可）" : fault === "relay-crash" ? "（リレーが送信後・記録前にクラッシュ）" : ""}`,
    dualTitle: "デュアルライト（別々に書く）",
    dualHint: "DB への保存と、メッセージ送信を別々の操作で行う",
    outboxTitle: "トランザクショナルアウトボックス",
    outboxHint: "状態と outbox レコードを1つのトランザクションで保存し、リレーが後から送る",
    app: "注文サービス",
    appRole: "注文を保存し、イベントを発行する",
    database: "データベース",
    databaseRole: "正本（Azure Cosmos DB など）",
    orders: orders => `注文: ${orders.length > 0 ? orders.join(", ") : "なし"}`,
    outboxRow: orders => `outbox（未送信）: ${orders.length > 0 ? orders.join(", ") : "なし"}`,
    sameTransaction: "同じトランザクション",
    trafficLegend: "黄: 要求・配送 ／ 緑: コミット応答 ／ 赤: 失敗応答 ／ 紫: 再配送。動きは下のアニメーション設定で切り替えられます。",
    relay: "リレー",
    relayRole: "未送信を読んで送信し、送信済みを記録（例: Azure Functions の Cosmos DB トリガー）",
    broker: "メッセージブローカー",
    brokerRole: "例: Azure Service Bus",
    consumerNode: "受信側サービス",
    consumerRole: consumer => consumer === "idempotent" ? "冪等: 同じ ID は1回だけ処理" : "冪等でない: 届くたびに処理",
    processed: orders => `処理: ${orders.length > 0 ? orders.join(", ") : "なし"}`,
    messages: orders => `メッセージ: ${orders.length > 0 ? orders.join(", ") : "なし"}`,
    crashed: "クラッシュ",
    unavailable: "利用不可",
    none: "—",
    dualLinks: last => {
      if (!last) return ["—", "—", "—"];
      const { step, dual } = last;
      return [
        step.order === null ? "新しい注文なし" : `① 注文 #${step.order} を DB にコミット`,
        dual === "none" ? "—"
          : dual === "sent" ? `② 別の操作として #${step.order} を送信`
          : dual === "crashed" ? "② ここでクラッシュ。メッセージは送られない"
          : "② 送信に失敗。DB はコミット済みで、再送もされない",
        dual === "sent" ? `#${step.order} が届く` : "届くものなし",
      ];
    },
    outboxLinks: (last, pending) => {
      if (!last) return ["—", "—", "—", "—"];
      const { step, outbox } = last;
      const sent = list(outbox.sent);
      const stored = step.order === null ? "新しい注文なし"
        : `① 注文 #${step.order} と outbox を1回でコミット${outbox.appCrashed ? "。直後にクラッシュしても記録は残る" : ""}`;
      return [
        stored,
        outbox.relay === "idle" ? "② 未送信なし" : `② 未送信 ${outbox.relay === "blocked" ? list(pending) : sent} を読む`,
        outbox.relay === "blocked" ? "ブローカー利用不可。未送信のまま保持"
          : outbox.relay === "idle" ? "—"
          : outbox.relay === "unmarked" ? `${sent} を送信。記録前にリレーがクラッシュ`
          : `${sent} を送信し、送信済みを記録`,
        outbox.sent.length === 0 ? "届くものなし"
          : outbox.redelivered.length > 0 ? `${sent} が届く（${list(outbox.redelivered)} は再送）` : `${sent} が届く`,
      ];
    },
    inDatabase: "DB に保存された注文",
    downstream: "受信側に届いた注文",
    lost: "失われた通知",
    duplicates: "重複処理",
    observationTitle: "観察",
    summary: ({ step, dual, outbox }) => step === 0 ? "未開始。"
      : `ステップ ${step}。失われた通知は、デュアルライト ${lostEvents(dual)} 件、アウトボックス ${lostEvents(outbox)} 件。`,
    observation: (state, { scenario, consumer }) => {
      const { step, total, dual, outbox } = state;
      if (step === 0) return "「1ステップ」または「再生」で、同じ操作と障害を両方のレーンに起こします。";
      const base = `DB に保存されたのに通知が失われた注文は、デュアルライト ${lostEvents(dual)} 件、アウトボックス ${lostEvents(outbox)} 件。`;
      if (scenario === "crash") {
        return step < 2 ? base : `${base}デュアルライトでは #2 が DB にだけ残り、他のサービスは変更を知りません。アウトボックスはレコードが同じトランザクションで保存済みなので、リレーが送りました。`;
      }
      if (scenario === "broker") {
        if (step < 2) return base;
        return step < total
          ? `${base}アウトボックスは、ブローカーが復旧するまで未送信を ${outbox.pending.length} 件保持しています。遅れますが失われません。`
          : `${base}復旧後、リレーが保持していた未送信を順に送りました。デュアルライトの失われた通知は戻りません。`;
      }
      if (step < 2) return base;
      if (step < 3) return `${base}リレーが #2 を送った直後に落ちました。送信済みの記録がないため、#2 は未送信のまま残ります。`;
      return consumer === "plain"
        ? `${base}リレーが #2 を再送し、冪等でない受信側は重複して処理しました（重複処理 ${duplicateEffects(outbox)} 回）。アウトボックスは「少なくとも1回」の配送で、重複への備えが必要です。`
        : `${base}リレーが #2 を再送しましたが、受信側がメッセージ ID で重複を無視したため、処理は1回です（重複処理 ${duplicateEffects(outbox)} 回）。`;
    },
  },
  en: {
    scenario: "Scenario",
    scenarios: {
      crash: ["App crashes after the commit", "The app dies right after committing order #2. With separate writes the message is lost. With the outbox, the record was saved in the same transaction, so the relay sends it."],
      broker: ["Broker temporarily unavailable", "The broker is unavailable for orders #2 and #3. Separate writes fail to send and the messages are lost. The outbox keeps them pending and sends them after recovery at step 4."],
      duplicate: ["Relay crashes after publishing, before recording it", "The relay sends #2 and then dies before recording it as sent. After the restart it sends #2 again, so delivery is at-least-once. Switch the consumer's idempotency to compare."],
    },
    consumer: "Consumer",
    consumers: { plain: "Not idempotent (processes every delivery)", idempotent: "Idempotent (ignores duplicate message IDs)" },
    keyPoint: "When the state update and the message are sent separately, a failure in between leaves only one of them applied. The outbox saves the state change and the message to send in one transaction, and a relay sends it afterward, so the message is not lost. The cost is at-least-once delivery, so consumers must tolerate duplicates.",
    scriptTitle: "Operation script",
    scriptHelp: "Each step is one order followed by a relay run. The failure listed for a step hits both lanes under the same conditions.",
    event: ({ order, fault }) => order === null ? "Broker recovers"
      : `Order #${order}${fault === "app-crash" ? " (app crashes after the commit)" : fault === "broker-down" ? " (broker unavailable)" : fault === "relay-crash" ? " (relay crashes after publishing, before recording)" : ""}`,
    dualTitle: "Dual write (separate writes)",
    dualHint: "Saving to the database and sending the message are separate operations",
    outboxTitle: "Transactional outbox",
    outboxHint: "State and an outbox record are saved in one transaction, then a relay sends them",
    app: "Order service",
    appRole: "Saves orders and publishes events",
    database: "Database",
    databaseRole: "Source of truth (for example, Azure Cosmos DB)",
    orders: orders => `Orders: ${orders.length > 0 ? orders.join(", ") : "none"}`,
    outboxRow: orders => `Outbox (unsent): ${orders.length > 0 ? orders.join(", ") : "none"}`,
    sameTransaction: "Same transaction",
    trafficLegend: "Yellow: request or delivery / Green: commit response / Red: failure response / Purple: redelivery. Motion can be changed below.",
    relay: "Relay",
    relayRole: "Reads unsent records, publishes them, and records them as sent (for example, an Azure Functions Cosmos DB trigger)",
    broker: "Message broker",
    brokerRole: "For example, Azure Service Bus",
    consumerNode: "Consumer service",
    consumerRole: consumer => consumer === "idempotent" ? "Idempotent: handles each ID once" : "Not idempotent: handles every delivery",
    processed: orders => `Processed: ${orders.length > 0 ? orders.join(", ") : "none"}`,
    messages: orders => `Messages: ${orders.length > 0 ? orders.join(", ") : "none"}`,
    crashed: "Crashed",
    unavailable: "Unavailable",
    none: "—",
    dualLinks: last => {
      if (!last) return ["—", "—", "—"];
      const { step, dual } = last;
      return [
        step.order === null ? "No new order" : `① Commit order #${step.order} to the DB`,
        dual === "none" ? "—"
          : dual === "sent" ? `② Publish #${step.order} as a separate operation`
          : dual === "crashed" ? "② Crash here. The message is never sent"
          : "② Publish fails. The DB is already committed and nothing resends it",
        dual === "sent" ? `#${step.order} arrives` : "Nothing arrives",
      ];
    },
    outboxLinks: (last, pending) => {
      if (!last) return ["—", "—", "—", "—"];
      const { step, outbox } = last;
      const sent = list(outbox.sent);
      const stored = step.order === null ? "No new order"
        : `① Commit order #${step.order} and the outbox record together${outbox.appCrashed ? ". The record survives a crash right after" : ""}`;
      return [
        stored,
        outbox.relay === "idle" ? "② Nothing unsent" : `② Read unsent ${outbox.relay === "blocked" ? list(pending) : sent}`,
        outbox.relay === "blocked" ? "Broker unavailable. Records stay pending"
          : outbox.relay === "idle" ? "—"
          : outbox.relay === "unmarked" ? `Published ${sent}. The relay crashed before recording it`
          : `Published ${sent} and recorded it as sent`,
        outbox.sent.length === 0 ? "Nothing arrives"
          : outbox.redelivered.length > 0 ? `${sent} arrives (${list(outbox.redelivered)} is a resend)` : `${sent} arrives`,
      ];
    },
    inDatabase: "Orders saved in the DB",
    downstream: "Orders that reached the consumer",
    lost: "Lost notifications",
    duplicates: "Duplicate processing",
    observationTitle: "What to notice",
    summary: ({ step, dual, outbox }) => step === 0 ? "Not started."
      : `Step ${step}. Lost notifications: ${lostEvents(dual)} with dual write, ${lostEvents(outbox)} with the outbox.`,
    observation: (state, { scenario, consumer }) => {
      const { step, total, dual, outbox } = state;
      if (step === 0) return "Use Next step or Play to apply the same operations and failures to both lanes.";
      const base = `Orders saved in the DB whose notification was lost: ${lostEvents(dual)} with dual write, ${lostEvents(outbox)} with the outbox. `;
      if (scenario === "crash") {
        return step < 2 ? base : `${base}With dual write, #2 exists only in the DB and no other service knows about it. With the outbox, the record was saved in the same transaction, so the relay sent it.`;
      }
      if (scenario === "broker") {
        if (step < 2) return base;
        return step < total
          ? `${base}Until the broker recovers, the outbox keeps ${outbox.pending.length} unsent record(s). They are delayed, not lost.`
          : `${base}After recovery the relay sent the held records in order. The lost notifications of dual write do not come back.`;
      }
      if (step < 2) return base;
      if (step < 3) return `${base}The relay crashed right after sending #2. Nothing records it as sent, so #2 stays unsent.`;
      return consumer === "plain"
        ? `${base}The relay sent #2 again and the non-idempotent consumer processed it twice (duplicate processing: ${duplicateEffects(outbox)}). The outbox is at-least-once, so you must plan for duplicates.`
        : `${base}The relay sent #2 again, but the consumer ignored the duplicate message ID, so it was processed once (duplicate processing: ${duplicateEffects(outbox)}).`;
    },
  },
} satisfies Record<Language, OutboxText>;
