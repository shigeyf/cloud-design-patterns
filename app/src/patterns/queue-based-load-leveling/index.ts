import type { Pattern } from "../../app/pattern";
import { QueueDemo } from "./QueueDemo";

export const queuePattern = {
  id: "queue-based-load-leveling",
  title: "キューによる負荷平準化",
  englishTitle: "Queue-Based Load Leveling",
  category: "Messaging / Throughput",
  wave: 0,
  model: "stepped",
  summary: "同じ急増をキューあり・なしで比較し、処理先を守る代わりにどれだけ待ちが生じるかを見ます。",
  objectives: [
    "キューは一時的な負荷の急増を吸収するが、処理能力自体は増やさない。",
    "到着が処理能力を上回り続けると待ちが積み上がり、容量に達すれば新規受付も拒否される。",
  ],
  Demo: QueueDemo,
  architecture: {
    description: "受付とデータベースへの保存を分け、処理側が安全な速度で追いつけるようにする構成です。",
    nodes: [
      { name: "クライアント", role: "処理を依頼" },
      { name: "Azure App Service", role: "入力を検証し、作業を受け付ける", via: "HTTP で依頼" },
      { name: "Azure Service Bus", role: "メッセージを保持するキュー", via: "作業を投入" },
      { name: "Azure Functions", role: "メッセージを受信し、並列度を制御して処理", via: "待ち分を受信" },
      { name: "Azure SQL Database", role: "結果を永続化", via: "結果を保存" },
    ],
    response: "Azure App Service → クライアント：投入成功後に HTTP 202 を返す構成例です。202 は受付済みを示し、保存完了ではありません。",
  },
  notes: [
    "処理結果が必要な場合は、状態確認用の API などを別途設計します。すぐに結果が必要な同期処理には向きません。",
    "Functions の最大並列度が高すぎると、SQL Database に負荷が移ります。滞留件数だけでなく最古メッセージの経過時間も監視します。",
    "デモでは、処理枠を得たリクエストはそのステップ内で完了します。待機時間は仮想ステップ数で、Azure の実測値ではありません。永続化・再試行・重複配送・タイムアウトは再現しません。",
  ],
  references: [
    { label: "Microsoft Learn: キュー ベースの負荷平準化", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/queue-based-load-leveling" },
    { label: "Amazon Builders’ Library: キューの滞留", url: "https://builder.aws.com/content/3EuRcgkTP1MI0c7zM8W6HL3WIqA/avoiding-insurmountable-queue-backlogs" },
  ],
  english: {
    summary: "Compare the same burst with and without a queue to see how protecting the worker can add wait time.",
    objectives: [
      "A queue absorbs temporary bursts without increasing processing capacity.",
      "When arrivals keep exceeding capacity, waits build up and new requests are rejected once the queue is full.",
    ],
    architecture: {
      description: "Separate request intake from database writes so the worker can catch up at a safe rate.",
      nodes: [
        { name: "Client", role: "Requests work" },
        { name: "Azure App Service", role: "Validates input and accepts work", via: "HTTP request" },
        { name: "Azure Service Bus", role: "Queues messages", via: "Enqueue work" },
        { name: "Azure Functions", role: "Receives queued messages and controls processing concurrency", via: "Receive queued work" },
        { name: "Azure SQL Database", role: "Persists results", via: "Save result" },
      ],
      response: "Azure App Service → Client: in this example, the service returns HTTP 202 after enqueueing succeeds. This acknowledges acceptance, not completion.",
    },
    notes: [
      "If callers need results, provide a separate status API or another way to check for completion. This pattern is not suitable for synchronous work that needs an immediate result.",
      "Setting Functions concurrency too high can shift the load to SQL Database. Monitor the age of the oldest queued message as well as queue depth.",
      "In the demo, requests given a processing slot complete in that step. Wait is measured in simulation steps, not Azure timings. The demo does not model persistence, retries, duplicate delivery, or timeouts.",
    ],
    references: [
      { label: "Microsoft Learn: Queue-Based Load Leveling pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling" },
      { label: "Amazon Builders’ Library: Avoiding insurmountable queue backlogs", url: "https://builder.aws.com/content/3EuRcgkTP1MI0c7zM8W6HL3WIqA/avoiding-insurmountable-queue-backlogs" },
    ],
  },
} satisfies Pattern;
