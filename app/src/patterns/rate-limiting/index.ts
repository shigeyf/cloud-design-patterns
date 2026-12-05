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
    description: "Service Bus で要求を保管し、Azure Functions に実装する送信ワーカーが下流 API の許容量に合わせて送信ペースを制御する構成例です。ワーカーは送信枠がある分だけメッセージを取得し、下流の 429 と Retry-After も処理します。",
    nodes: [
      { ...azureServices.serviceBus, role: "まだ送信していない作業をキューに保持" },
      { ...azureServices.functions, role: "送信レートと Retry-After による停止・再送をコードで制御", via: "送信枠分を PeekLock で取得" },
      { name: "下流 API", role: "受理結果、または HTTP 429 と Retry-After を返す", via: "ワーカーが HTTP 要求を送信" },
    ],
    response: "下流 API → 送信ワーカー：成功したメッセージは Complete で完了し、429 の場合は未完了のまま再送待ちにします。ワーカーが Retry-After を読み、同じ下流への送信を停止して、待機後に再開します。",
  },
  notes: [
    "この例で制御するのは呼び出し側の送信量です。下流側で超過を拒否するスロットリングと併用できます。",
    "Service Bus は要求の保管を担当します。下流 HTTP API の 429 を解釈し、Retry-After に従って送信を止める処理は送信ワーカーに実装します。Service Bus SDK の再試行は Service Bus との通信を対象とします。",
    "この構成例では、Functions の定期実行から Service Bus SDK を使い、送信枠に合わせて受信します。Service Bus トリガーの並列度設定だけでは、毎秒の送信件数や Retry-After による停止を制御できません。",
    "PeekLock で取得したメッセージは、下流での処理が成功してから Complete します。ワーカーで再送を待つ間は、必要に応じてロックを更新します。Abandon は即座に再配送可能にする操作で、Retry-After の待機時間を指定する操作ではありません。",
    "デモの送信待ちキューは、未送信と 429 応答が戻った後の再送待ちをまとめた表示です。送信中の要求は別に数えます。実装では Service Bus の未取得メッセージと、ワーカーが取得済みの再送待ちを管理します。",
    "キューによる負荷平準化と同じサービスを使えますが、この例のワーカーは下流 API の呼び出し数を制御します。キューによる平準化の例では、ワーカー自身が仕事を処理して結果を保存します。",
    "両方式ともデモでは受理まで再送しますが、本番では Retry-After を尊重しつつ、試行回数や待ち時間に上限を設けます。",
    "キューには待ち時間と保持コストが伴います。量と滞留時間を監視して上限を設け、再送に備えて冪等性や試行上限を設計します。",
    "複数のワーカーが同じ下流を使う場合は、共有する予算を割り当てるか、レート制限と停止時刻を調整する必要があります。キュー自体は送信レートを保証しません。",
    "秒数や容量、429 の発生条件はいずれもデモ用です。Azure サービスの既定値や保証を示すものではありません。",
  ],
  references: [
    { label: "Microsoft Learn: レート制限パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/rate-limiting-pattern" },
    { label: "Microsoft Learn: Service Bus のメッセージロックと完了処理", url: "https://learn.microsoft.com/ja-jp/azure/service-bus-messaging/message-transfers-locks-settlement" },
    { label: "RFC 9110: Retry-After", url: "https://www.rfc-editor.org/rfc/rfc9110#section-10.2.3" },
  ],
  english: {
    summary: "Queue requests at the sender and pace their release to match downstream capacity.",
    objectives: [
      "Compare the API calls and 429 responses needed to deliver the same workload with burst-and-retry versus pacing before sending.",
      "Observe a backend 429, stop sending for the Retry-After interval, and resume when it expires.",
    ],
    architecture: {
      description: "In this example, Service Bus stores requests while a sender worker implemented in Azure Functions paces calls to match the downstream API's allowance. The worker receives only as many messages as its send budget permits and handles downstream 429 responses and Retry-After.",
      nodes: [
        { ...azureServices.serviceBus, role: "Queues work that has not yet been dispatched" },
        { ...azureServices.functions, role: "Worker code controls the send rate, Retry-After pauses, and retries", via: "PeekLock receive within budget" },
        { name: "Downstream API", role: "Returns acceptance or HTTP 429 with Retry-After", via: "Worker sends HTTP requests" },
      ],
      response: "Downstream API → sender worker: successful messages are settled with Complete; a 429 leaves the message unsettled for retry. The worker reads Retry-After, pauses sending to the same API, and resumes after the wait.",
    },
    notes: [
      "This example limits the caller’s send rate. It can be combined with server-side throttling that rejects excess requests.",
      "Service Bus stores requests. The sender worker must implement handling of downstream HTTP 429 responses and Retry-After pauses. Service Bus SDK retries apply to communication with Service Bus.",
      "In this example, a scheduled function uses the Service Bus SDK to receive within its send budget. Service Bus trigger concurrency settings alone do not enforce a per-second send rate or a Retry-After pause.",
      "Messages received with PeekLock are completed only after downstream processing succeeds. Renew locks as needed while the worker waits to retry. Abandon makes a message immediately available for redelivery; it does not specify a Retry-After delay.",
      "The demo's send queue combines unsent requests and retry-waiting requests whose 429 responses have returned. In-flight requests are counted separately. An implementation manages both messages not yet received from Service Bus and received messages waiting for retry in the worker.",
      "Queue-Based Load Leveling can use the same services, but this worker controls calls to a downstream API. In the load-leveling example, the worker processes the jobs itself and stores the results.",
      "Both lanes retry until accepted in this demo. In production, honor Retry-After and cap retry attempts or total wait time.",
      "Queues add wait time and storage cost. Bound and monitor queue size and age, and design for safe retries and retry limits.",
      "Workers that share a backend must partition its budget or coordinate their rates and pauses. A queue does not guarantee a send rate.",
      "The timing, capacity, and 429 trigger are demo assumptions, not Azure service defaults or guarantees.",
    ],
    references: [
      { label: "Microsoft Learn: Rate Limiting pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/rate-limiting-pattern" },
      { label: "Microsoft Learn: Service Bus message locks and settlement", url: "https://learn.microsoft.com/en-us/azure/service-bus-messaging/message-transfers-locks-settlement" },
      { label: "RFC 9110: Retry-After", url: "https://www.rfc-editor.org/rfc/rfc9110#section-10.2.3" },
    ],
  },
} satisfies Pattern;
