import type { Language } from "../../app/language";
import { fastRtt, slowRtt, timeout } from "./model";
import type { AggregationConfig, CallOutcome, ClientStyle, Condition, GatewayResponse, LaneView, Plan, Policy, SegmentKind, ServiceId } from "./model";

export type AggregationCopy = {
  conditionLabel: string;
  conditions: Record<Condition, [name: string, description: string]>;
  policyLabel: string;
  policies: Record<Policy, string>;
  policyHint: string;
  styleLabel: string;
  styles: Record<ClientStyle, string>;
  styleHint: string;
  purpose: string;
  assumptions: string;
  direct: string;
  gateway: string;
  sceneClient: string;
  sceneGateway: string;
  sceneHelp: string;
  clock: string;
  ms: (value: number) => string;
  services: Record<ServiceId, string>;
  chartCaption: string;
  legend: Record<SegmentKind, string>;
  rowRequest: string;
  directRow: (service: string) => string;
  gatewayRow: (service: string) => string;
  slowest: string;
  outcomes: Record<CallOutcome, string>;
  tilesTitle: string;
  tile: { pending: string; shown: string; missing: string; error: string };
  responses: Record<GatewayResponse, string>;
  directResult: (parts: number) => string;
  slowRequests: string;
  settled: string;
  parts: string;
  notYet: string;
  observation: string;
  ready: string;
  watch: Record<Condition, string>;
  result: (config: AggregationConfig, plan: Plan) => string;
  summary: (clock: number, direct: LaneView, gateway: LaneView) => string;
};

export const aggregationCopy = {
  ja: {
    conditionLabel: "バックエンドの状態",
    conditions: {
      healthy: ["すべて正常", "3 つのサービスが、それぞれの処理時間で応答します。"],
      slow: ["配送サービスが遅い", `配送サービスの処理が 900 仮想 ms かかり、呼び出しは ${timeout} 仮想 ms でタイムアウトします。`],
      failing: ["顧客プロフィールがエラー", "顧客プロフィールのサービスが、処理後にエラーを返します。"],
    },
    policyLabel: "ゲートウェイの失敗時の方針",
    policies: { partial: "部分応答（取れた分を返す）", strict: "厳格（1 つでも失敗なら全体をエラー）" },
    policyHint: "ゲートウェイありの側にだけ適用します。",
    styleLabel: "ゲートウェイなしのクライアントの呼び方",
    styles: { sequential: "順番に呼ぶ（前の応答を待つ）", parallel: "並列に呼ぶ" },
    styleHint: "ゲートウェイなしの側にだけ適用します。",
    purpose: `スマートフォンの画面 1 つに、注文・配送・顧客プロフィールの 3 つのサービスのデータが必要です。クライアントとゲートウェイの間は低速な回線（往復 ${slowRtt} 仮想 ms）、ゲートウェイとサービスの間は高速なネットワーク（往復 ${fastRtt} 仮想 ms）とします。左は、クライアントが 3 つのサービスを直接呼びます。右は、1 回の要求をゲートウェイが受け、3 つのサービスを並列に呼んで 1 つの応答に合成します。`,
    assumptions: "時間は仮想ミリ秒で、同じ条件を左右に適用しています。",
    direct: "ゲートウェイなし：クライアントが 3 サービスを呼ぶ",
    gateway: "ゲートウェイ集約：1 回の要求をゲートウェイが集約する",
    sceneClient: "クライアント",
    sceneGateway: "ゲートウェイ",
    sceneHelp: "球は要求、チェックまたは×は応答です。高速な通信も再生中に表示します。タイムアウトには応答がありません。",
    clock: "仮想時刻",
    ms: value => `${value} 仮想 ms`,
    services: { order: "注文", shipment: "配送", profile: "顧客プロフィール" },
    chartCaption: "時間の流れ（横軸は仮想時間。左右のレーンで同じ目盛り）",
    legend: { slow: "低速な回線", fast: "高速なネットワーク", work: "サービスの処理・応答待ち", wait: "ゲートウェイが集約中" },
    rowRequest: "クライアント → ゲートウェイ（1 回の要求）",
    directRow: service => `クライアント → ${service}`,
    gatewayRow: service => `ゲートウェイ → ${service}`,
    slowest: "最も遅い呼び出し",
    outcomes: { ok: "✓ 成功", timeout: "✗ タイムアウト", error: "✗ エラー" },
    tilesTitle: "画面に出る部品",
    tile: { pending: "待機中", shown: "表示", missing: "欠落", error: "全体エラーで非表示" },
    responses: {
      full: "1 つの応答に合成して返しました。",
      partial: "取れた部品だけを合成して返しました（欠けた部分は明示します）。",
      error: "厳格な方針のため、全体をエラーとして返しました。",
    },
    directResult: parts => parts === 3 ? "3 つの部品がそろいました。" : `${parts} / 3 の部品だけがそろいました。クライアントが失敗ごとに処理します。`,
    slowRequests: "低速な回線を通した要求",
    settled: "結果が確定するまでの仮想時間",
    parts: "画面に出た部品",
    notYet: "—",
    observation: "観察",
    ready: "「1ステップ」または「再生」で始めます。1 ステップは仮想の 100 ms です。",
    watch: {
      healthy: "低速な回線に、左は要求と応答を何度も流し、右は 1 回だけ流します。",
      slow: "遅いサービスは、ゲートウェイを使っても最終的な待ち時間を決めます。タイムアウトまでは待ちます。",
      failing: "エラーは早く返りますが、その結果を画面にどう出すかは、ゲートウェイの方針で決まります。",
    },
    result: (config, plan) => {
      const { direct, gateway } = plan;
      const parts = [
        `仮想時間は、ゲートウェイなしが ${direct.settled} ms、ありが ${gateway.settled} ms で、低速な回線を通した要求は 3 回と 1 回でした。`,
      ];
      if (config.clientStyle === "parallel") {
        parts.push("クライアントが並列に呼ぶと、時間の差は小さくなり、この条件ではゲートウェイありのほうが遅い場合もあります。ゲートウェイの利点は、低速な回線を通す要求と接続を減らし、失敗時の方針を 1 か所にまとめられることです。");
      } else if (gateway.settled < direct.settled) {
        parts.push("差の大部分は、低速な回線の往復回数から生まれます。");
      }
      if (config.condition === "slow") parts.push("ゲートウェイの待ち時間は、最も遅い呼び出し（配送サービス）のタイムアウトで決まります。");
      if (gateway.response === "partial") parts.push(`部分応答の方針では、${gateway.parts} / 3 の部品を返し、欠けた部分を明示します。`);
      if (gateway.response === "error") parts.push("厳格な方針では、1 つの失敗が全体のエラーになります。部分応答で足りるかは、業務の要件で決めます。");
      return parts.join(" ");
    },
    summary: (clock, direct, gateway) =>
      `仮想時刻 ${clock} ms。ゲートウェイなし：低速な回線への要求 ${direct.sent} 回、部品 ${direct.parts} / 3。ゲートウェイあり：低速な回線への要求 ${gateway.sent} 回、部品 ${gateway.parts} / 3。`,
  },
  en: {
    conditionLabel: "Backend condition",
    conditions: {
      healthy: ["All healthy", "All three services respond within their normal processing times."],
      slow: ["Shipping service is slow", `Shipping takes 900 virtual ms to process, so calls to it time out after ${timeout} virtual ms.`],
      failing: ["Customer profile fails", "The customer profile service returns an error after processing."],
    },
    policyLabel: "Gateway policy on failure",
    policies: { partial: "Partial response (return what succeeded)", strict: "Strict (any failure fails the whole response)" },
    policyHint: "Applies only to the gateway side.",
    styleLabel: "How the client calls without a gateway",
    styles: { sequential: "One after another (wait for each response)", parallel: "In parallel" },
    styleHint: "Applies only to the side without a gateway.",
    purpose: `One mobile screen needs data from three services: orders, shipping and customer profile. The link between the client and the gateway is slow (${slowRtt} virtual ms round trip), and the network between the gateway and the services is fast (${fastRtt} virtual ms round trip). On the left, the client calls the three services directly. On the right, the gateway receives one request, calls the three services in parallel and composes one response.`,
    assumptions: "Times are virtual milliseconds, and both sides get the same conditions.",
    direct: "Without a gateway: the client calls three services",
    gateway: "Gateway Aggregation: the gateway aggregates one request",
    sceneClient: "Client",
    sceneGateway: "Gateway",
    sceneHelp: "A ball is a request; a check or cross is a response. Fast trips appear during playback too. A timeout has no response.",
    clock: "Virtual time",
    ms: value => `${value} virtual ms`,
    services: { order: "Orders", shipment: "Shipping", profile: "Customer profile" },
    chartCaption: "Timeline (horizontal axis is virtual time; both lanes share the same scale)",
    legend: { slow: "Slow link", fast: "Fast network", work: "Service processing / waiting", wait: "Gateway aggregating" },
    rowRequest: "Client → gateway (one request)",
    directRow: service => `Client → ${service}`,
    gatewayRow: service => `Gateway → ${service}`,
    slowest: "Slowest call",
    outcomes: { ok: "✓ Succeeded", timeout: "✗ Timed out", error: "✗ Error" },
    tilesTitle: "Parts on the screen",
    tile: { pending: "Waiting", shown: "Shown", missing: "Missing", error: "Hidden by whole-response error" },
    responses: {
      full: "Composed and returned one response.",
      partial: "Composed and returned only the parts that succeeded, flagging what is missing.",
      error: "Under the strict policy, returned an error for the whole response.",
    },
    directResult: parts => parts === 3 ? "All three parts arrived." : `Only ${parts} of 3 parts arrived. The client handles each failure itself.`,
    slowRequests: "Requests over the slow link",
    settled: "Virtual time until the outcome is settled",
    parts: "Parts on the screen",
    notYet: "—",
    observation: "Observation",
    ready: "Press “Next step” or “Play” to begin. One step is 100 virtual ms.",
    watch: {
      healthy: "Over the slow link, the left side sends requests and responses repeatedly, while the right side sends them once.",
      slow: "A slow service still sets the final wait even with the gateway. The gateway waits until the timeout.",
      failing: "An error returns quickly, but the gateway policy decides how it shows up on the screen.",
    },
    result: (config, plan) => {
      const { direct, gateway } = plan;
      const parts = [
        `Virtual time was ${direct.settled} ms without a gateway and ${gateway.settled} ms with one, with 3 requests versus 1 over the slow link.`,
      ];
      if (config.clientStyle === "parallel") {
        parts.push("When the client calls in parallel, the time gap shrinks and, in some conditions, the gateway side is even slower. The gateway's benefit is fewer requests and connections over the slow link and one place to define failure handling.");
      } else if (gateway.settled < direct.settled) {
        parts.push("Most of the difference comes from the number of slow-link round trips.");
      }
      if (config.condition === "slow") parts.push("The gateway's wait is set by the timeout of its slowest call, the shipping service.");
      if (gateway.response === "partial") parts.push(`Under the partial-response policy it returns ${gateway.parts} of 3 parts and flags what is missing.`);
      if (gateway.response === "error") parts.push("Under the strict policy, one failure becomes an error for the whole response. Whether a partial response is enough is a business decision.");
      return parts.join(" ");
    },
    summary: (clock, direct, gateway) =>
      `Virtual time ${clock} ms. Without a gateway: ${direct.sent} slow-link requests, ${direct.parts} of 3 parts. With the gateway: ${gateway.sent} slow-link requests, ${gateway.parts} of 3 parts.`,
  },
} satisfies Record<Language, AggregationCopy>;
