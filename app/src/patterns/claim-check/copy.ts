import type { Language } from "../../app/language";
import { claimSize, crashInterval, payloadSize, slowConsumerLag } from "./model";
import type { ClaimLane, ClaimScenario, ClaimSettings, ClaimState, Redemption, SendOutcome } from "./model";

export type ObservationKey = "idle" | "delivered" | "rejected" | "orphan" | "expired";

export type ClaimText = Record<
  "purpose" | "scenario" | "unitNote" | "inlineTitle" | "claimTitle" | "inlineDescription" | "claimDescription" |
  "producer" | "consumer" | "broker" | "blobStorage" | "rejected" | "expired" | "crashed" | "observationTitle" |
  "legendMessage" | "legendReference" | "legendPayload" | "legendFailure" |
  "processed" | "rejectedCount" | "expiredCount" | "crashes" | "orphans" | "blobs" | "brokerTotal" | "brokerHeld",
  string
> & {
  scenarios: Record<ClaimScenario, string>;
  fields: Record<keyof ClaimSettings, string>;
  observations: Record<ObservationKey, string | ((size: number, limit: number) => string)>;
  profile: Record<ClaimScenario, (settings: ClaimSettings) => string>;
  stepPayload: (size: number, limit: number) => string;
  payloadCaption: (size: number) => string;
  messageSize: (size: number, limit: number) => string;
  held: (size: number) => string;
  blobCaption: (blobs: number, orphans: number) => string;
  inlineStatus: (lane: ClaimLane, size: number, limit: number, step: number) => string;
  claimStatus: (lane: ClaimLane, size: number, step: number) => string;
  summary: (state: ClaimState, limit: number) => string;
};

type Phrases = {
  waiting: string;
  sent: (size: number) => string;
  rejected: (size: number, limit: number) => string;
  inlineCrashed: string;
  storedThenSent: (size: number) => string;
  storedThenCrashed: (size: number) => string;
  processed: (sentAt: number, step: number) => string;
  deleted: string;
  expired: (sentAt: number, step: number) => string;
  swept: (count: number) => string;
  join: string;
  end: string;
};

function status(phrases: Phrases, parts: readonly (string | false | null)[]) {
  return parts.filter(Boolean).join(phrases.join) + phrases.end;
}

function inlineLine(p: Phrases, lane: ClaimLane, size: number, limit: number, step: number) {
  if (step === 0) return p.waiting;
  const outcome: Record<SendOutcome, string> = {
    delivered: p.sent(size), rejected: p.rejected(size, limit), crashed: p.inlineCrashed,
  };
  return status(p, [outcome[lane.outcome], lane.redeemed && p.processed(lane.redeemed.sentAt, step)]);
}

function claimLine(p: Phrases, lane: ClaimLane, size: number, step: number) {
  if (step === 0) return p.waiting;
  const redeemed = (redemption: Redemption) => redemption.result === "processed"
    ? `${p.processed(redemption.sentAt, step)}${p.join}${p.deleted}`
    : p.expired(redemption.sentAt, step);
  return status(p, [
    lane.outcome === "crashed" ? p.storedThenCrashed(size) : p.storedThenSent(size),
    lane.redeemed && redeemed(lane.redeemed),
    lane.swept > 0 && p.swept(lane.swept),
  ]);
}

const ja: Phrases = {
  waiting: "まだ何も送られていません。",
  sent: size => `本文 ${size} 単位をそのままメッセージで送信`,
  rejected: (size, limit) => `本文 ${size} 単位が上限 ${limit} を超え、拒否（届かない）`,
  inlineCrashed: "送信側が停止し、何も送られない",
  storedThenSent: size => `本文 ${size} 単位を Blob に保存し、参照（${claimSize} 単位）を送信`,
  storedThenCrashed: size => `本文 ${size} 単位を Blob に保存した後、送信側が停止：参照は送られない`,
  processed: (sentAt, step) => sentAt === step ? "受信側が処理" : `受信側がステップ ${sentAt} の分を処理`,
  deleted: "処理後に Blob を削除",
  expired: (sentAt, step) => `受信側が${sentAt === step ? "" : `ステップ ${sentAt} の`}参照で取得を試みたが、Blob は保存期間切れで失敗`,
  swept: count => `保存期間切れの Blob ${count} 件を削除`,
  join: "。",
  end: "。",
};

const en: Phrases = {
  waiting: "Nothing has been sent yet.",
  sent: size => `Sends the ${size}-unit payload inside the message`,
  rejected: (size, limit) => `Payload of ${size} units exceeds the limit of ${limit}: rejected, never delivered`,
  inlineCrashed: "The producer crashed, so nothing is sent",
  storedThenSent: size => `Stores the ${size}-unit payload in Blob Storage, then sends a ${claimSize}-unit reference`,
  storedThenCrashed: size => `Stores the ${size}-unit payload, then the producer crashes: no reference is sent`,
  processed: (sentAt, step) => sentAt === step ? "The consumer processes it" : `The consumer processes the step ${sentAt} message`,
  deleted: "The blob is deleted after processing",
  expired: (sentAt, step) => `The consumer redeems ${sentAt === step ? "the" : `the step ${sentAt}`} reference, but the blob passed its retention period: failed`,
  swept: count => `Retention removed ${count} ${count === 1 ? "blob" : "blobs"}`,
  join: ". ",
  end: ".",
};

const jaUnit = (value: number) => `${value} 単位`;
const enUnit = (value: number) => `${value} ${value === 1 ? "unit" : "units"}`;
const cycle = (payload: number, separator: string) => [1, 2, 3, 4].map(step => payloadSize(step, payload)).join(separator);

export const claimCopy = {
  ja: {
    purpose: "大きな本文をメッセージに載せず、保管先に置いて参照（クレームチェック）だけを送ります。同じ荷物を左は丸ごと、右は参照で運びます。",
    scenario: "シナリオ",
    unitNote: "サイズ・保存期間は仮想の単位とステップで、Azure の実測値や制限値ではありません。",
    scenarios: { mixed: "大きさがまちまちの本文", slow: "受信側の処理が遅い", crash: "送信側が保存後に停止" },
    fields: { limit: "メッセージサイズ上限（単位）", payload: "最大の本文サイズ（単位）", retention: "Blob の保存期間（ステップ）" },
    profile: {
      mixed: ({ payload }) => `毎ステップ 1 件。本文サイズは ${cycle(payload, "、")} 単位の順に繰り返し、受信側は届いたメッセージをすぐ処理します。`,
      slow: ({ retention }) => `受信側は送信の ${slowConsumerLag} ステップ後に処理します。Blob は ${retention} ステップを過ぎると保存期間ルールで削除されます。`,
      crash: ({ retention }) => `${crashInterval} ステップごとに、送信側が保存後・送信前に停止します。孤立した Blob は ${retention} ステップを過ぎると削除されます。`,
    },
    stepPayload: (size, limit) => `このステップの本文：${jaUnit(size)}（上限 ${limit} 単位）`,
    inlineTitle: "Claim Check なし：本文をそのまま送る",
    claimTitle: "Claim Check あり：本文は Blob、参照だけ送る",
    inlineDescription: "本文を載せたメッセージをブローカーへ送ります。上限を超えるとメッセージごと拒否されます。",
    claimDescription: "本文を Blob Storage に保存し、参照だけを送ります。受信側が参照から本文を取得し、処理後に削除します。",
    producer: "送信側",
    consumer: "受信側",
    broker: "ブローカー",
    blobStorage: "Blob Storage",
    rejected: "拒否",
    expired: "期限切れ",
    crashed: "停止",
    payloadCaption: size => `本文 ${size}`,
    messageSize: (size, limit) => `${size} / 上限 ${limit}`,
    held: size => `滞留 ${size}`,
    blobCaption: (blobs, orphans) => `${blobs} 件 · 孤立 ${orphans}`,
    legendMessage: "メッセージ",
    legendReference: "参照メッセージ",
    legendPayload: "本文の保存・取得",
    legendFailure: "拒否・失敗",
    processed: "処理完了",
    rejectedCount: "拒否（サイズ超過）",
    expiredCount: "取得失敗（期限切れ）",
    crashes: "送信側の停止",
    orphans: "孤立した Blob",
    blobs: "保管中の Blob",
    brokerTotal: "ブローカー通過量（累計・単位）",
    brokerHeld: "ブローカー滞留量（単位）",
    inlineStatus: (lane, size, limit, step) => inlineLine(ja, lane, size, limit, step),
    claimStatus: (lane, size, step) => claimLine(ja, lane, size, step),
    observationTitle: "ここに注目",
    observations: {
      idle: "「再生」か「1ステップ」から始めてください。左は本文ごと送り、右は本文を保管して参照だけを送ります。拒否される件数と、ブローカーを通るデータ量を比べます。",
      delivered: `本文がブローカーの上限に収まるときは、左も届きます。ただし本文の分だけブローカーを通ります。右はいつも ${claimSize} 単位の参照だけです。`,
      rejected: (size, limit) => `本文 ${size} 単位は上限 ${limit} を超えるため、左はメッセージごと拒否されて届きません。右は本文を Blob に預けて、${claimSize} 単位の参照だけを送るので処理できます。`,
      orphan: "送信側が保存後・送信前に停止しました。左は何も残りませんが、右は参照のない Blob が残ります。クレームチェックでは、本文の削除や保存期間のルールも一緒に設計します。",
      expired: "受信側が遅れて、Blob の保存期間が過ぎてから参照を使いました。メッセージは届いても本文がなく、処理できません。左は本文がメッセージに入っているので処理できます。保存期間はメッセージの待ち時間より長くします。",
    },
    summary: (state, limit) =>
      `左：${inlineLine(ja, state.inline, state.size, limit, state.step)}右：${claimLine(ja, state.claim, state.size, state.step)}`,
  },
  en: {
    purpose: "Keep a large payload out of the message: store it externally and send only a reference (the claim check). The same payloads travel whole on the left and by reference on the right.",
    scenario: "Scenario",
    unitNote: "Sizes and retention are virtual units and steps, not Azure measurements or limits.",
    scenarios: { mixed: "Mixed payload sizes", slow: "Slow consumer", crash: "Producer crashes after storing" },
    fields: { limit: "Message size limit (units)", payload: "Largest payload size (units)", retention: "Blob retention (steps)" },
    profile: {
      mixed: ({ payload }) => `One payload per step. Sizes repeat as ${cycle(payload, ", ")} units, and the consumer processes each message right away.`,
      slow: ({ retention }) => `The consumer processes each message ${slowConsumerLag} steps after it is sent. The retention policy deletes blobs older than ${retention} ${retention === 1 ? "step" : "steps"}.`,
      crash: ({ retention }) => `Every ${crashInterval} steps the producer crashes after storing and before sending. Orphan blobs are deleted once older than ${retention} ${retention === 1 ? "step" : "steps"}.`,
    },
    stepPayload: (size, limit) => `Payload this step: ${enUnit(size)} (limit: ${limit})`,
    inlineTitle: "Without Claim Check: payload in the message",
    claimTitle: "With Claim Check: payload in Blob, reference sent",
    inlineDescription: "The message carries the whole payload to the broker. If it exceeds the limit, the whole message is rejected.",
    claimDescription: "The payload goes to Blob Storage and only a reference is sent. The consumer fetches the payload by reference and deletes it after processing.",
    producer: "Producer",
    consumer: "Consumer",
    broker: "Broker",
    blobStorage: "Blob Storage",
    rejected: "Rejected",
    expired: "Expired",
    crashed: "Crashed",
    payloadCaption: size => `Payload ${size}`,
    messageSize: (size, limit) => `${size} / limit ${limit}`,
    held: size => `Held ${size}`,
    blobCaption: (blobs, orphans) => `${blobs} · orphans ${orphans}`,
    legendMessage: "Message",
    legendReference: "Reference message",
    legendPayload: "Payload store / fetch",
    legendFailure: "Rejected / failed",
    processed: "Processed",
    rejectedCount: "Rejected (too large)",
    expiredCount: "Redeem failed (expired)",
    crashes: "Producer crashes",
    orphans: "Orphan blobs",
    blobs: "Blobs in storage",
    brokerTotal: "Through broker · total (units)",
    brokerHeld: "Held in broker (units)",
    inlineStatus: (lane, size, limit, step) => inlineLine(en, lane, size, limit, step),
    claimStatus: (lane, size, step) => claimLine(en, lane, size, step),
    observationTitle: "What to watch",
    observations: {
      idle: "Select Play or Next step. The left lane sends each payload inside the message; the right lane stores it and sends only a reference. Compare rejections and the data volume passing through the broker.",
      delivered: `When the payload fits the broker's limit, the left lane delivers too, but the whole payload passes through the broker. The right lane always sends just a ${claimSize}-unit reference.`,
      rejected: (size, limit) => `A ${size}-unit payload exceeds the limit of ${limit}, so the left lane's message is rejected and never arrives. The right lane stores the payload in Blob Storage and sends a ${claimSize}-unit reference, so it is processed.`,
      orphan: "The producer crashed after storing and before sending. The left lane leaves nothing behind, but the right lane leaves a blob with no reference. With a claim check, design payload deletion and retention together with the messages.",
      expired: "The consumer was late and redeemed the reference after the blob's retention period. The message arrived, but the payload is gone and cannot be processed. The left lane still works because the payload travels in the message. Keep retention longer than the time a message can wait.",
    },
    summary: (state, limit) =>
      `Left: ${inlineLine(en, state.inline, state.size, limit, state.step)} Right: ${claimLine(en, state.claim, state.size, state.step)}`,
  },
} satisfies Record<Language, ClaimText>;
