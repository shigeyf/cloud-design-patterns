import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";

export const competingConsumersPattern = {
  id: "competing-consumers",
  title: "競合コンシューマー",
  englishTitle: "Competing Consumers",
  category: "Asynchronous Processing",
  wave: 1,
  model: "stepped",
  loadDemo: () => import("./Demo").then(module => module.CompetingConsumersDemo),
  summary: "同じキューを複数のコンシューマーで取り合い、1 件ずつ分担して処理します。1 台の場合とバックログの消化を比べます。",
  objectives: [
    "メッセージは複数のコンシューマーのうち 1 台だけが受け取り、並行して処理されることで、バックログの消化が速くなることを確認する。",
    "コンシューマーが処理中に停止した場合、ロックが切れた後にメッセージが再配信され、別の台が処理を引き継ぐ流れを確認する。",
  ],
  architecture: {
    description: "送信側が Service Bus のキューにメッセージを入れます。Azure Functions のインスタンスが同じキューからメッセージを取り合い、各メッセージはロックを取れた 1 つのインスタンスだけが処理します。",
    nodes: [
      { name: "送信側アプリ", role: "処理依頼をメッセージとして送る" },
      { ...azureServices.serviceBus, role: "メッセージを保持し、受信時にロックして 1 つのコンシューマーにだけ渡すキュー", via: "メッセージ送信" },
      { ...azureServices.functions, role: "Service Bus トリガーで受信するコンシューマー。負荷に応じてインスタンスが増減する", via: "ロックして受信" },
      { ...azureServices.sqlDatabase, role: "処理結果を保存。再配信されても二重に反映されないよう冪等に書き込む", via: "結果を書き込み" },
    ],
    response: "Azure Functions が処理に成功するとメッセージを完了し、キューから削除します。失敗や停止でロックが切れたメッセージは再び受信できる状態に戻ります。",
  },
  notes: [
    "メッセージの配信は少なくとも 1 回です。ロックが切れると再配信され、同じ処理が複数回実行され得ます。処理は冪等にするか、重複を検出します。",
    <>処理順序は保証されません。順序が重要な場合は、<a href="#/patterns/sequential-convoy">シーケンシャルコンボイ</a>のようにセッション単位で順序を保つ方法を検討します。メッセージごとに優先度が異なる場合は<a href="#/patterns/priority-queue">優先度キュー</a>と組み合わせます。</>,
    "コンシューマーを増やしても、1 件の処理時間は短くなりません。データベースなどの下流が処理できる並列度を超えないよう、台数と同時実行数を調整します。",
    "毒メッセージ（常に失敗するメッセージ）は、配信回数の上限を超えたらデッドレターキューへ移します。使わない場面：処理が 1 件ずつの厳密な順序を要求するとき、またはメッセージが少なく 1 台で十分なときは、このパターンの複雑さに見合いません。",
    "デモのステップは仮想的な時間で、1 件の処理時間・ロックの有効時間・復旧時間は固定の仮定です。Azure の既定値や実測値を示すものではありません。",
  ],
  references: [
    { label: "Microsoft Learn: 競合コンシューマー パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/competing-consumers" },
    { label: "Microsoft Learn: Service Bus のメッセージ転送、ロック、決済", url: "https://learn.microsoft.com/ja-jp/azure/service-bus-messaging/message-transfers-locks-settlement" },
  ],
  english: {
    summary: "Several consumers compete for messages on one queue and share the work one message at a time. Compare how quickly one consumer and a group clear a backlog.",
    objectives: [
      "See that exactly one consumer receives each message, and that processing in parallel clears a backlog sooner.",
      "See what happens when a consumer stops mid-processing: the lock expires, the message is redelivered, and another consumer takes over.",
    ],
    architecture: {
      description: "The sender puts messages on a Service Bus queue. Azure Functions instances compete for messages on the same queue, and only the instance that obtains the lock processes each message.",
      nodes: [
        { name: "Sender app", role: "Sends work requests as messages" },
        { ...azureServices.serviceBus, role: "Queue that holds messages and, on receive, locks each one for a single consumer", via: "Send message" },
        { ...azureServices.functions, role: "Consumers triggered by Service Bus; instances scale out and in with load", via: "Lock and receive" },
        { ...azureServices.sqlDatabase, role: "Stores results, written idempotently so redelivery does not apply a change twice", via: "Write result" },
      ],
      response: "When Azure Functions succeeds, the message is completed and removed from the queue. If a failure or a stopped instance lets the lock expire, the message becomes available again.",
    },
    notes: [
      "Delivery is at least once. When a lock expires the message is redelivered, so the same work can run more than once. Make processing idempotent or detect duplicates.",
      <>Processing order is not guaranteed. If order matters, consider keeping it per session as in <a href="#/patterns/sequential-convoy">Sequential Convoy</a>. If messages differ in urgency, combine this with a <a href="#/patterns/priority-queue">Priority Queue</a>.</>,
      "More consumers do not make one message faster. Tune the number of instances and their concurrency so that downstream resources, such as a database, are not overloaded.",
      "Move poison messages (those that always fail) to a dead-letter queue after a maximum delivery count. When not to use it: if strict one-at-a-time ordering is required, or if volume is low enough for a single consumer, this pattern adds complexity without benefit.",
      "Demo steps are virtual time. Processing time, lock duration, and recovery time are fixed assumptions, not Azure defaults or measurements.",
    ],
    references: [
      { label: "Microsoft Learn: Competing Consumers pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/competing-consumers" },
      { label: "Microsoft Learn: Service Bus message transfers, locks, and settlement", url: "https://learn.microsoft.com/en-us/azure/service-bus-messaging/message-transfers-locks-settlement" },
    ],
  },
} satisfies Pattern;
