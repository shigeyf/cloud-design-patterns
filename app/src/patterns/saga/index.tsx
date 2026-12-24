import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";

export const sagaPattern = {
  id: "saga",
  title: "Saga",
  englishTitle: "Saga",
  category: "Data & Consistency",
  wave: 4,
  model: "stepped",
  loadDemo: () => import("./Demo").then(module => module.SagaDemo),
  summary: "サービスごとに別のデータベースを持つ構成で、1つの業務処理を各サービスのローカルトランザクションの連なりとして進め、途中で失敗したら完了済みのステップを補償して整合性を保ちます。",
  objectives: [
    "同じ注文で、Saga がない場合とある場合を並べ、後続のステップが失敗したときに確定済みの操作がどうなるかを比較する。",
    "失敗するステップを切り替え、完了済みのステップだけが逆順に補償されることを確認する。",
    "オーケストレーションとコレオグラフィで、補償を始める判断を誰が行い、どのメッセージが流れるかの違いを確認する。",
  ],
  architecture: {
    description: "注文 API からの要求を、Azure Logic Apps のワークフローがオーケストレーターとして受け持ちます。各サービスは Azure App Service 上で動き、自分のデータベースへのローカルトランザクションを実行します。命令と結果のイベントは Azure Service Bus を介してやり取りします。",
    nodes: [
      { name: "クライアント", role: "注文を送信する" },
      { ...azureServices.logicApps, role: "Saga の進行を管理するオーケストレーター。各ステップを順に呼び、失敗時は開発者が定義した補償処理を実行する", via: "注文の開始" },
      { ...azureServices.serviceBus, role: "命令と結果のイベントをメッセージとして配送する。トピックとサブスクリプションを使えば、イベントを関係するサービスへ配れる", via: "命令・イベント" },
      { ...azureServices.appService, role: "在庫・決済・配送の各サービス。ローカルトランザクションと、それを打ち消す補償操作を提供する", via: "メッセージの受信" },
    ],
    response: "コレオグラフィでは、オーケストレーターを置かず、各サービスが Service Bus のイベントを購読して自分で次のステップや補償を実行します。どちらの場合も、Azure のサービス自体が補償を自動生成するわけではなく、補償操作は業務ごとに設計して実装します。",
  },
  notes: [
    "ローカルトランザクションは各サービスで確定済みなので、ロールバックはできません。補償は「元に戻す」操作ではなく、業務として打ち消す新しい操作です。返金や在庫の解放のように、補償できるステップと、メール送信のように補償できないステップを区別して順序を設計します。",
    "Saga には ACID の分離性がありません。完了前の途中状態（在庫だけ確保済みなど）が他の処理から見えたり、補償が走る間に別の処理が同じデータを更新したりします。セマンティックロックや再読み込みなどの対策を検討します。",
    "各ステップと補償は、メッセージの再配信や再試行で複数回届いても結果が変わらない（冪等な）ようにします。補償自体が失敗することもあるため、再試行、監視、人手による対応を用意します。",
    "オーケストレーションは流れが1か所にまとまり見通しが良い反面、オーケストレーターが単一の障害点になり得ます。コレオグラフィは調整役が不要ですが、サービスが増えると全体の流れを追いにくくなります。",
    "1つのデータベースで ACID トランザクションが使える場合や、ステップ同士が強く結合している場合は、Saga を使わず通常のトランザクションを使います。",
    <>関連パターン：打ち消し操作の設計は<a href="#/patterns/compensating-transaction">補償トランザクション</a>、イベントによる連携は<a href="#/patterns/choreography">コレオグラフィ</a>、データベースの更新とメッセージ送信を確実に結び付ける<a href="#/patterns/transactional-outbox">トランザクショナルアウトボックス</a>。</>,
    "デモのステップや件数は相対的な仮想値で、Azure サービスの実測値ではありません。",
  ],
  references: [
    { label: "Microsoft Learn: Saga 分散トランザクション パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/saga" },
    { label: "Microsoft Learn: Azure Logic Apps でのワークフローのエラーと例外の処理", url: "https://learn.microsoft.com/ja-jp/azure/logic-apps/error-exception-handling" },
    { label: "Microsoft Learn: Azure Service Bus メッセージングの概要", url: "https://learn.microsoft.com/ja-jp/azure/service-bus-messaging/service-bus-messaging-overview" },
  ],
  english: {
    summary: "When each service owns its database, run one business operation as a chain of local transactions and, if a later step fails, compensate the completed steps to keep the data consistent.",
    objectives: [
      "Compare the same order without and with a saga to see what happens to committed operations when a later step fails.",
      "Change the failing step and confirm that only the completed steps are compensated, in reverse order.",
      "See, for orchestration and choreography, who decides to start compensating and which messages flow.",
    ],
    architecture: {
      description: "An Azure Logic Apps workflow acts as the orchestrator for requests from the order API. Each service runs on Azure App Service and performs a local transaction against its own database. Commands and result events travel through Azure Service Bus.",
      nodes: [
        { name: "Client", role: "Submits the order" },
        { ...azureServices.logicApps, role: "Orchestrator that manages saga progress. Calls each step in turn and, on failure, runs the compensation you defined", via: "Start order" },
        { ...azureServices.serviceBus, role: "Delivers commands and result events as messages. Topics and subscriptions can route events to the services that need them", via: "Commands / events" },
        { ...azureServices.appService, role: "The stock, payment, and shipping services. Each offers a local transaction and a compensating operation that undoes it", via: "Message receipt" },
      ],
      response: "With choreography, you drop the orchestrator and each service subscribes to Service Bus events and runs its own next step or compensation. In both cases, no Azure service generates compensation for you; you design and implement it for each business operation.",
    },
    notes: [
      "Each service has already committed its local transaction, so it cannot be rolled back. Compensation is not an undo; it is a new business operation that counteracts the earlier one. Tell compensable steps, such as a refund or releasing stock, from steps that cannot be compensated, such as sending an email, and design the order accordingly.",
      "A saga has no ACID isolation. Intermediate states (for example, only stock reserved) are visible to other work, and another process can update the same data while compensation runs. Consider countermeasures such as semantic locks and rereading values.",
      "Make every step and compensation idempotent so that redelivered or retried messages do not change the result. Compensation can fail too, so plan for retries, monitoring, and manual handling.",
      "Orchestration keeps the flow in one place and is easier to follow, but the orchestrator can become a single point of failure. Choreography needs no coordinator, but the overall flow gets harder to trace as services are added.",
      "When one database can use an ACID transaction, or when the steps are tightly coupled, use a regular transaction instead of a saga.",
      <>Related patterns: <a href="#/patterns/compensating-transaction">Compensating Transaction</a> covers designing the undo operations, <a href="#/patterns/choreography">Choreography</a> covers coordinating through events, and <a href="#/patterns/transactional-outbox">Transactional Outbox</a> reliably ties a database update to sending a message.</>,
      "Steps and counts in the demo are relative, virtual values, not Azure service measurements.",
    ],
    references: [
      { label: "Microsoft Learn: Saga distributed transactions pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/saga" },
      { label: "Microsoft Learn: Handle workflow errors and exceptions in Azure Logic Apps", url: "https://learn.microsoft.com/en-us/azure/logic-apps/error-exception-handling" },
      { label: "Microsoft Learn: What is Azure Service Bus?", url: "https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-messaging-overview" },
    ],
  },
} satisfies Pattern;
