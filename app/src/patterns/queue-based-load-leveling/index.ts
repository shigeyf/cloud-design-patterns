import { azureServices } from "../../app/azure-services";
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
    description: "リクエストが急増しても、Service Bus のキューが未処理の作業を保持します。Functions は受付とは別に、データベースが処理できるペースでキューから作業を取り出します。",
    nodes: [
      { name: "クライアント", role: "処理を依頼" },
      { ...azureServices.appService, role: "入力を検証し、作業を受け付ける API", via: "HTTP リクエスト" },
      { ...azureServices.serviceBus, role: "未処理のメッセージを保持するキュー", via: "キューに投入" },
      { ...azureServices.functions, role: "Service Bus トリガーで受信し、並列度を制御して処理", via: "受信" },
      { ...azureServices.sqlDatabase, role: "処理結果を永続化", via: "書き込み" },
    ],
    response: "Azure App Service → クライアント：作業をキューに入れた後、処理を待たずに HTTP 202 Accepted を返します。202 は受付済みを示し、保存完了ではありません。",
  },
  notes: [
    "処理結果が必要な場合は、状態確認用の API などを別途設計します。すぐに結果が必要な同期処理には向きません。",
    "SQL Database に負荷が移らないよう、Functions のインスタンスごとの並列度と最大インスタンス数を合わせて調整します。キューの滞留件数だけでなく、最も長く待っているメッセージの待ち時間も監視します。",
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
      description: "When requests spike, the Service Bus queue holds pending work. Functions processes the backlog separately from request intake, at a rate the database can handle.",
      nodes: [
        { name: "Client", role: "Requests work" },
        { ...azureServices.appService, role: "API that validates input and accepts work", via: "HTTP request" },
        { ...azureServices.serviceBus, role: "Queue that holds pending messages", via: "Enqueue" },
        { ...azureServices.functions, role: "Processes messages via a Service Bus trigger with bounded concurrency", via: "Receive" },
        { ...azureServices.sqlDatabase, role: "Persists processing results", via: "Write" },
      ],
      response: "Azure App Service → Client: once the work is queued, the API returns HTTP 202 Accepted without waiting for processing. This confirms acceptance, not completion.",
    },
    notes: [
      "If callers need results, provide a separate status API or another way to check for completion. This pattern is not suitable for synchronous work that needs an immediate result.",
      "Tune both per-instance Functions concurrency and the maximum instance count to avoid shifting the load to SQL Database. Monitor the oldest message's wait time as well as queue depth.",
      "In the demo, requests given a processing slot complete in that step. Wait is measured in simulation steps, not Azure timings. The demo does not model persistence, retries, duplicate delivery, or timeouts.",
    ],
    references: [
      { label: "Microsoft Learn: Queue-Based Load Leveling pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling" },
      { label: "Amazon Builders’ Library: Avoiding insurmountable queue backlogs", url: "https://builder.aws.com/content/3EuRcgkTP1MI0c7zM8W6HL3WIqA/avoiding-insurmountable-queue-backlogs" },
    ],
  },
} satisfies Pattern;
