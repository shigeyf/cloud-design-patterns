import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";
import { SchedulerAgentSupervisorDemo } from "./Demo";

export const schedulerAgentSupervisorPattern = {
  id: "scheduler-agent-supervisor",
  title: "スケジューラー・エージェント・スーパーバイザー",
  englishTitle: "Scheduler Agent Supervisor",
  category: "Reliability & Placement",
  wave: 5,
  model: "stepped",
  Demo: SchedulerAgentSupervisorDemo,
  summary: "複数のステップからなる分散処理を Scheduler、Agent、Supervisor の 3 つの役割で調整し、一時的な障害や処理の中断から回復します。回復できなければ完了済みの作業を取り消します。",
  objectives: [
    "状態を記録しない投げっぱなしの構成と、状態ストアと Supervisor を持つ構成を、同じエージェントの障害で比較する。",
    "完了期限、再試行の上限、補償による取り消しが、止まったタスクをどう扱うかを確認する。",
    "遅れて届いた応答と再試行が重なると、冪等でない処理が重複することを確認する。",
  ],
  architecture: {
    description: "Scheduler は、注文などの複数ステップのワークフローを進め、各ステップの状態と完了期限を状態ストアに記録します。リモートのサービスを使うステップでは、キューを介して Agent に依頼します。Supervisor は定期的に状態ストアを調べ、期限を過ぎても実行中のままのステップを見つけて、再試行か取り消しを依頼します。Microsoft Learn の例では、Durable Functions が Scheduler、Service Bus のキューが依頼と応答の経路、Azure Cosmos DB が状態ストアです。",
    nodes: [
      { ...azureServices.functions, role: "Scheduler と Supervisor を実行する（Learn の例では Durable Functions）。ステップを順に進め、別の関数が期限切れのステップを定期的に探す" },
      { ...azureServices.serviceBus, role: "Scheduler と Agent の間で、依頼と応答を非同期に運ぶキュー。重複検出を有効にして、再試行で重複したメッセージを破棄できる", via: "依頼と応答のメッセージ" },
      { ...azureServices.containerApps, role: "Agent の実行先の例。リモートのサービスやリソースを呼び出し、完了期限の中で再試行する（短い処理なら同じ関数アプリ内のアクティビティ関数でもよい）", via: "メッセージの受信と応答" },
      { ...azureServices.cosmosDb, role: "状態ストア。ステップごとの状態、完了期限、失敗回数を永続化し、Scheduler と Supervisor が読み書きする。条件付きの更新で、同じステップを複数の担当が回復しないようにする", via: "状態と期限の記録・検索" },
    ],
    response: "Agent → Scheduler：応答が期限内に届けばステップが完了します。届かなければ状態ストアの記録が「実行中」のまま期限切れになり、Supervisor が再試行を依頼します。",
  },
  notes: [
    "実装は複雑で、起こりうる障害ごとの試験が必要です。機能試験に加えて、障害を注入する試験を計画します。Supervisor はコンポーネントを再起動しません。それはホスティング基盤の役割です。",
    "再試行は、Agent、オーケストレーションのランタイム、クライアントライブラリ、メッセージング、Supervisor の各層で独立して行われると、障害中の依存先への呼び出しが掛け算で増えます。Scheduler が永続的なエンドツーエンドの再試行予算を持ち、ほかの層の再試行を、合計が予算を超えないように設定または無効化します。",
    "同じステップが複数回実行されることがあります。たとえば、遅れていた Agent が完了したあとで再試行が始まるためです。各ステップは冪等にし、再試行では同じ識別子を引き継いで、下流のサービスが重複を排除できるようにします。期限後に届いた応答は Scheduler が無視しますが、Agent がすでに実行した副作用は残ります。",
    <>Supervisor の実行間隔は、止まったステップが放置される時間と、状態ストアへの負荷・コストのトレードオフです。ステップの標準的な所要時間と、許容できる検知の遅れに合わせて調整します。複数の Supervisor を動かす場合は、条件付きの更新で同じステップを重複して回復しないようにします。Supervisor を 1 つに絞りたいときは、<a href="#/patterns/leader-election">リーダー選出</a>が使えます。</>,
    "状態ストアと補償のログは、Scheduler、Agent、Supervisor より長く生きる永続的な資産として扱います。補償のログは、取り消しが逆順に実行できるよう順序を保ち、決済データなどを追跡するなら、そのデータと同じ分類と保持ルールを引き継ぎます。補償自体が失敗することもあるため、「補償中」「補償完了」「補償失敗」を、単一のエラー状態にまとめずに表します。",
    "このパターンは、受け付けた作業を失わない設計のため、下流が遅くなると、呼び出し元に見える背圧ではなく、処理中の記録が増え続けます。有界のキューや同時実行数の上限、滞留が閾値を超えたときの受付拒否など、投入側に流入の制限を設けます。",
    <>使わない方がよい場合: タスクがリモートのサービスやリソースを呼び出さないとき。分散の障害を防ぐ対象がなく、調整のコストだけが増えます。1 つの操作で終わる一時的な障害なら、<a href="#/patterns/retry">リトライ</a>で足ります。</>,
    <>取り消しの考え方は<a href="#/patterns/compensating-transaction">補償トランザクション</a>、再試行の設計は<a href="#/patterns/retry">リトライ</a>を参照してください。</>,
    "デモの 1 ステップは仮想の時間単位です。完了期限、再試行の回数、課金の回数は相対的な値で、Azure での実測値や推奨値を表すものではありません。デモは 1 件のタスクと 1 つの障害するエージェントだけを扱い、並行する多数のタスクや Supervisor の走査コストは表しません。",
  ],
  references: [
    { label: "Microsoft Learn: スケジューラー エージェント スーパーバイザー パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/scheduler-agent-supervisor" },
    { label: "Microsoft Learn: Azure Service Bus メッセージングの概要", url: "https://learn.microsoft.com/ja-jp/azure/service-bus-messaging/service-bus-messaging-overview" },
    { label: "Microsoft Learn: Azure Cosmos DB の概要", url: "https://learn.microsoft.com/ja-jp/azure/cosmos-db/overview" },
  ],
  english: {
    summary: "Coordinate a multistep distributed task with three roles, Scheduler, Agent and Supervisor, to recover from transient faults and interrupted processing, and undo the completed work when recovery is not possible.",
    objectives: [
      "Compare a fire-and-forget setup that records no state with one that has a state store and a Supervisor, under the same agent failure.",
      "See how the complete-by time, the retry limit and compensation deal with a stuck task.",
      "See that a late response combined with a retry duplicates a step that is not idempotent.",
    ],
    architecture: {
      description: "The Scheduler runs a multistep workflow such as an order and records each step's state and complete-by time in a state store. For steps that use a remote service, it asks an Agent through queues. The Supervisor periodically examines the state store, finds steps still running past their deadline, and requests a retry or an undo. In the Microsoft Learn example, Durable Functions is the Scheduler, Service Bus queues carry requests and responses, and Azure Cosmos DB is the state store.",
      nodes: [
        { ...azureServices.functions, role: "Runs the Scheduler and the Supervisor (Durable Functions in the Learn example). Drives the steps in order, while another function periodically looks for expired steps" },
        { ...azureServices.serviceBus, role: "Queues that carry requests and responses between the Scheduler and the Agent asynchronously. Duplicate detection can discard messages duplicated by retries", via: "Request and response messages" },
        { ...azureServices.containerApps, role: "An example host for the Agent. Calls the remote service or resource and retries within the complete-by time (for short work, an activity function in the same function app also works)", via: "Receive messages and respond" },
        { ...azureServices.cosmosDb, role: "The state store. Persists each step's state, complete-by time and failure count, and is read and written by the Scheduler and the Supervisor. Conditional updates keep several workers from recovering the same step", via: "Record and query state and deadlines" },
      ],
      response: "From the Agent to the Scheduler: if the response arrives in time, the step completes. If not, the record stays Processing past its complete-by time and the Supervisor requests a retry.",
    },
    notes: [
      "The pattern is hard to implement and needs testing of every failure mode. Plan fault-injection testing along with functional tests. The Supervisor does not restart components; that is the hosting infrastructure's job.",
      "If the Agent, orchestration runtime, client library, messaging and Supervisor each retry independently, the calls to a failing dependency multiply. Make the Scheduler own a durable end-to-end retry budget, and configure or disable retries in the other layers so their combined maximum cannot exceed it.",
      "A step can run more than once, for example when a retry starts after a slow Agent has already finished. Make each step idempotent, and carry the same identifier across retries so downstream services can de-duplicate. The Scheduler ignores a response that arrives after the deadline, but a side effect the Agent already performed remains.",
      <>The Supervisor's cadence trades how long a stuck step lingers against load and cost on the state store. Tune it to typical step duration and the acceptable detection delay. With several Supervisors, use conditional updates so they do not recover the same step twice. If you need one Supervisor, <a href="#/patterns/leader-election">Leader Election</a> can provide it.</>,
      "Treat the state store and the compensation log as durable assets that outlive the Scheduler, Agents and Supervisor. Keep the compensation log ordered so undo runs in reverse, and have it inherit the classification and retention rules of the data it tracks, such as payment data. Compensation can itself fail, so represent in-progress, completed and failed compensation separately instead of one Error state.",
      "Because the pattern is built never to lose accepted work, a slow downstream shows up as a growing number of in-flight records, not as backpressure the caller can see. Add admission control on the submission path, such as a bounded queue, a cap on in-flight tasks, or rejecting submissions when the backlog passes a threshold.",
      <>When not to use it: the task does not call remote services or resources. There is no distributed failure to mitigate, and the coordination only adds cost. A transient fault within a single operation is handled by <a href="#/patterns/retry">Retry</a> alone.</>,
      <>For the idea of undoing work, see <a href="#/patterns/compensating-transaction">Compensating Transaction</a>. For retry design, see <a href="#/patterns/retry">Retry</a>.</>,
      "A step in the demo is a virtual unit of time. Complete-by times, retry counts and charge counts are relative values, not Azure measurements or recommendations. The demo handles one task and one failing agent only; it does not show many concurrent tasks or the cost of Supervisor scans.",
    ],
    references: [
      { label: "Microsoft Learn: Scheduler Agent Supervisor pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/scheduler-agent-supervisor" },
      { label: "Microsoft Learn: What is Azure Service Bus?", url: "https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-messaging-overview" },
      { label: "Microsoft Learn: Welcome to Azure Cosmos DB", url: "https://learn.microsoft.com/en-us/azure/cosmos-db/overview" },
    ],
  },
} satisfies Pattern;
