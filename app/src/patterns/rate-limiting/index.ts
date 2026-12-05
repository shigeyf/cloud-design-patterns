import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";
import { RateLimitingDemo } from "./Demo";

export const rateLimitingPattern = {
  id: "rate-limiting",
  title: "レート制限",
  englishTitle: "Rate Limiting",
  category: "Load & Messaging",
  wave: 1,
  model: "stepped",
  Demo: RateLimitingDemo,
  summary: "送信側で要求をキューに保持し、下流の容量に合わせて送信ペースを制御します。",
  objectives: [
    "同じ件数を届けるまでに、一括送信して拒否分を再送する方式と、送信前にペースを制御する方式で、API 呼び出し回数と 429 の件数を比較する。",
    "下流の 429 を受けたとき、Retry-After に従って送信を止め、時刻が来たら再開する動きを確認する。",
  ],
  architecture: {
    description: "下流 API の許容量に合わせて、送信側でペースを制御する例です。Azure Functions のワーカーは、送信枠がある分だけ Service Bus のキューから作業を取得します。",
    nodes: [
      { ...azureServices.serviceBus, role: "まだ送信していない作業をキューに保持" },
      { ...azureServices.functions, role: "定期実行するワーカーが送信枠を確認し、取得と送信を制御", via: "送信枠分を取得" },
      { name: "下流 API", role: "要求の受理または制限の状況を返す", via: "制御されたペースで要求を送信" },
    ],
    response: "ワーカーは下流の応答を見て仕事を確定または再送待ちにします。この例では 429 の Retry-After が示す時刻まで、同じ下流への送信を停止します。",
  },
  notes: [
    "この例で制御するのは呼び出し側の送信量です。下流側で超過を拒否するスロットリングと併用できます。",
    "両方式ともデモでは受理まで再送しますが、本番では Retry-After を尊重しつつ、試行回数や待ち時間に上限を設けます。",
    "キューには待ち時間と保持コストが伴います。量と滞留時間を監視して上限を設け、再送に備えて冪等性や試行上限を設計します。",
    "複数のワーカーが同じ下流を使う場合は、共有する予算を割り当てるか、レート制限と停止時刻を調整する必要があります。キュー自体は送信レートを保証しません。",
    "秒数や容量、429 の発生条件はいずれもデモ用です。Azure サービスの既定値や保証を示すものではありません。",
  ],
  references: [
    { label: "Microsoft Learn: レート制限パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/rate-limiting-pattern" },
    { label: "RFC 9110: Retry-After", url: "https://www.rfc-editor.org/rfc/rfc9110#section-10.2.3" },
  ],
  english: {
    summary: "Queue requests at the sender and pace their release to match downstream capacity.",
    objectives: [
      "Compare the API calls and 429 responses needed to deliver the same workload with burst-and-retry versus pacing before sending.",
      "Observe a backend 429, stop sending for the Retry-After interval, and resume when it expires.",
    ],
    architecture: {
      description: "The sender paces requests to match the downstream API's allowance. An Azure Functions worker takes only as much work from the Service Bus queue as its send budget permits.",
      nodes: [
        { ...azureServices.serviceBus, role: "Queues work that has not yet been dispatched" },
        { ...azureServices.functions, role: "A scheduled worker checks the send budget and controls intake and dispatch", via: "Receive within budget" },
        { name: "Downstream API", role: "Reports whether it accepted or throttled requests", via: "Requests at a controlled pace" },
      ],
      response: "The worker uses the backend response to settle the work or schedule it for another attempt. In this example a 429 pauses sending to the same API until its Retry-After interval expires.",
    },
    notes: [
      "This example limits the caller’s send rate. It can be combined with server-side throttling that rejects excess requests.",
      "Both lanes retry until accepted in this demo. In production, honor Retry-After and cap retry attempts or total wait time.",
      "Queues add wait time and storage cost. Bound and monitor queue size and age, and design for safe retries and retry limits.",
      "Workers that share a backend must partition its budget or coordinate their rates and pauses. A queue does not guarantee a send rate.",
      "The timing, capacity, and 429 trigger are demo assumptions, not Azure service defaults or guarantees.",
    ],
    references: [
      { label: "Microsoft Learn: Rate Limiting pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/rate-limiting-pattern" },
      { label: "RFC 9110: Retry-After", url: "https://www.rfc-editor.org/rfc/rfc9110#section-10.2.3" },
    ],
  },
} satisfies Pattern;
