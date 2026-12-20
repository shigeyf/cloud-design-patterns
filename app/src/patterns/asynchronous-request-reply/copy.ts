import type { Language } from "../../app/language";
import { syncHeld } from "./model";
import type { AsyncLogKind, AsyncState, ReplyScenario, ReplySettings, ReplyState, SyncLogKind, SyncState } from "./model";

export type ReplyText = Record<
  "scenario" | "purpose" | "assumption" | "sync" | "async" | "syncDescription" | "asyncDescription" | "client" | "server" | "connection" | "work" |
  "requests" | "held" | "outcome" | "knownAt" | "none" | "logTitle" | "legendWait" | "legendDone" | "legendFail" | "observationTitle" | "thisStep" | "noEvent",
  string
> & {
  scenarios: Record<ReplyScenario, string>;
  fields: Record<keyof ReplySettings, string>;
  syncStatus: Record<SyncState["status"], string>;
  asyncStatus: Record<AsyncState["status"], string>;
  syncLog: Record<SyncLogKind, string>;
  asyncLog: Record<AsyncLogKind, (retryAfter: number) => string>;
  observations: Record<"idle" | "waiting" | "timeout" | "polling" | "finishedAfterTimeout" | "finishedInTime", string>;
  profile: (scenario: ReplyScenario, settings: ReplySettings) => string;
  logLine: (step: number, text: string) => string;
  steps: (count: number) => string;
  summary: (state: ReplyState) => string;
};

const ja: ReplyText = {
  scenario: "処理の結果",
  purpose: "時間のかかる処理を、接続を保持して待つ方式と、202 Accepted で受け付けて状態 URL をポーリングする方式で比べます。後者は、処理に時間がかかっても、クライアントのタイムアウトに左右されずに結果を受け取れます。",
  assumption: "デモの仮定：処理時間、クライアントのタイムアウト、ポーリング間隔は、すべて仮想のステップで表します。ネットワーク遅延は含めず、リクエストはその回のステップ内で応答するものとします。実際の所要時間を示すものではありません。",
  scenarios: { success: "処理が成功", failure: "処理が失敗" },
  fields: { processing: "処理にかかるステップ数", timeout: "クライアントのタイムアウト（ステップ）", interval: "ポーリング間隔（ステップ）" },
  profile: (scenario, { processing, timeout, interval }) =>
    `ステップ 1 でリクエストを送り、処理は${processing} ステップかけて${scenario === "success" ? "成功" : "失敗"}します。クライアントは ${timeout} ステップまで待ち、ポーリングは ${interval} ステップごとです。`,
  sync: "同期（接続を保持）",
  async: "非同期リクエスト・リプライ",
  syncDescription: "クライアントは処理が終わるまで接続を開いたまま待ちます。待ち時間がタイムアウトを超えると、処理が続いていても結果を受け取れません。",
  asyncDescription: "サーバーは 202 Accepted と状態 URL を即座に返します。クライアントは接続を閉じ、間隔を空けて状態 URL に問い合わせます。",
  client: "クライアント",
  server: "サーバー",
  connection: "クライアントの接続",
  work: "サーバーの処理",
  thisStep: "このステップ",
  noEvent: "通信なし",
  syncStatus: { idle: "未送信", waiting: "待機中", done: "成功", failed: "エラーを受信", timedOut: "タイムアウト" },
  asyncStatus: { idle: "未送信", polling: "ポーリング中", done: "成功", failed: "失敗を確認" },
  syncLog: {
    send: "POST /jobs を送信。接続を保持して応答を待つ",
    response: "200 OK：結果を受信して接続を閉じる",
    failure: "500 エラーを受信して接続を閉じる",
    timeout: "クライアントがタイムアウトして接続を切断",
    orphan: "サーバーは処理を終えたが、結果を受け取るクライアントがいない",
  },
  asyncLog: {
    accepted: retryAfter => `POST /jobs → 202 Accepted（Location：状態 URL、Retry-After：${retryAfter}）。接続を閉じる`,
    running: () => "GET 状態 URL → 200 OK（状態：処理中）",
    done: () => "GET 状態 URL → 303 See Other。結果の URL から結果を取得",
    failed: () => "GET 状態 URL → 200 OK（状態：失敗、理由つき）",
  },
  logTitle: "通信の記録",
  logLine: (step, text) => `ステップ ${step}：${text}`,
  requests: "HTTP リクエスト数",
  held: "接続を保持したステップ数",
  outcome: "クライアントが得た結果",
  knownAt: "結果が分かったステップ",
  none: "—",
  steps: count => `${count} ステップ`,
  legendWait: "リクエスト・処理中",
  legendDone: "成功の応答",
  legendFail: "失敗・タイムアウト",
  observationTitle: "ここに注目",
  observations: {
    idle: "「再生」か「1ステップ」から始めてください。同じ処理を、接続を保持する方式と非同期リクエスト・リプライで比べます。",
    waiting: "左のクライアントは接続を開いたまま待っています。右のクライアントは 202 を受け取り、接続を閉じて自分の都合で状態 URL を確認します。",
    timeout: "左のクライアントはタイムアウトで待つのをやめました。サーバーの処理は続いていますが、その結果を受け取る手段がありません。",
    polling: "右は状態 URL に問い合わせ、処理中なら 200 で状態を受け取ります。ポーリング間隔を長くすると、リクエストは減りますが、結果が分かるまでの遅れは増えます。",
    finishedAfterTimeout: "右のクライアントはポーリングで最終結果を受け取りました。左は処理が終わる前にタイムアウトしており、同じ処理を再送すると二重に実行されるおそれがあります。",
    finishedInTime: "処理がタイムアウトより早く終わったので、左も結果を受け取れました。違いは、左は処理の間ずっと接続を保持し、右は問い合わせのときだけ接続を使う点です。",
  },
  summary: ({ step, sync, async }) =>
    `ステップ ${step}。同期：${syncText(sync, step, "ja", ja.syncStatus)}。非同期：リクエスト ${async.requests} 回、` +
    `${async.knownAt === null ? "結果はまだ不明" : `ステップ ${async.knownAt} で結果を確認`}。`,
};

const en: ReplyText = {
  scenario: "Outcome of the work",
  purpose: "Compare a long-running operation handled by holding the connection open with one accepted by returning 202 and polled through a status URL. The latter still delivers the result even when the work outlasts the client’s timeout.",
  assumption: "Demo assumption: processing time, the client’s timeout, and the polling interval are all expressed in virtual steps. Network latency is excluded, and each request is answered within the step it is sent. These are not real durations.",
  scenarios: { success: "Work succeeds", failure: "Work fails" },
  fields: { processing: "Processing time (steps)", timeout: "Client timeout (steps)", interval: "Polling interval (steps)" },
  profile: (scenario, { processing, timeout, interval }) =>
    `The request is sent at step 1 and the work takes ${processing} steps and ${scenario === "success" ? "succeeds" : "fails"}. The client waits up to ${timeout} steps and polls every ${interval} steps.`,
  sync: "Synchronous (hold the connection)",
  async: "Asynchronous request-reply",
  syncDescription: "The client keeps the connection open until the work finishes. If the wait exceeds the timeout, the client never gets the result even though the work continues.",
  asyncDescription: "The server immediately returns 202 Accepted and a status URL. The client closes the connection and asks the status URL at intervals.",
  client: "Client",
  server: "Server",
  connection: "Client connection",
  work: "Server work",
  thisStep: "This step",
  noEvent: "no traffic",
  syncStatus: { idle: "not sent", waiting: "waiting", done: "succeeded", failed: "error received", timedOut: "timed out" },
  asyncStatus: { idle: "not sent", polling: "polling", done: "succeeded", failed: "failure confirmed" },
  syncLog: {
    send: "POST /jobs sent. Holds the connection and waits for the response",
    response: "200 OK: result received, connection closed",
    failure: "500 error received, connection closed",
    timeout: "The client times out and drops the connection",
    orphan: "The server finishes, but no client is left to receive the result",
  },
  asyncLog: {
    accepted: retryAfter => `POST /jobs → 202 Accepted (Location: status URL, Retry-After: ${retryAfter}). Connection closed`,
    running: () => "GET status URL → 200 OK (status: in progress)",
    done: () => "GET status URL → 303 See Other. Fetches the result from the result URL",
    failed: () => "GET status URL → 200 OK (status: failed, with a reason)",
  },
  logTitle: "Traffic log",
  logLine: (step, text) => `Step ${step}: ${text}`,
  requests: "HTTP requests",
  held: "Steps the connection was held",
  outcome: "What the client got",
  knownAt: "Step when the result was known",
  none: "—",
  steps: count => `${count} ${count === 1 ? "step" : "steps"}`,
  legendWait: "Request / in progress",
  legendDone: "Successful response",
  legendFail: "Failure / timeout",
  observationTitle: "What to watch",
  observations: {
    idle: "Select Play or Next step. The same work is handled by holding a connection and by asynchronous request-reply, so you can compare them.",
    waiting: "On the left, the client keeps the connection open and waits. On the right, the client got a 202, closed the connection, and checks the status URL when it chooses.",
    timeout: "The left client gave up at its timeout. The server is still working, but there is no way to deliver the result.",
    polling: "On the right, each status check returns 200 with the current state while the work is in progress. A longer polling interval means fewer requests but a longer delay before the result is known.",
    finishedAfterTimeout: "The right client received the final result by polling. The left timed out before the work finished, and resending the same request could run the work twice.",
    finishedInTime: "The work finished before the timeout, so the left client also got its result. The difference: the left holds a connection for the whole time, while the right uses a connection only for each check.",
  },
  summary: ({ step, sync, async }) =>
    `Step ${step}. Synchronous: ${syncText(sync, step, "en", en.syncStatus)}. Asynchronous: ${async.requests} requests, ` +
    `${async.knownAt === null ? "result not yet known" : `result known at step ${async.knownAt}`}.`,
};

export const replyCopy: Record<Language, ReplyText> = { ja, en };

function syncText(sync: SyncState, step: number, language: Language, labels: ReplyText["syncStatus"]): string {
  if (sync.status === "idle") return labels.idle;
  const held = syncHeld(sync, step);
  return `${labels[sync.status]}${language === "ja" ? `（接続 ${held} ステップ）` : ` (connection held ${held} steps)`}`;
}
