import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";
import { CompensatingTransactionDemo } from "./Demo";

export const compensatingTransactionPattern = {
  id: "compensating-transaction",
  title: "補償トランザクション",
  englishTitle: "Compensating Transaction",
  category: "Data & Consistency",
  wave: 4,
  model: "stepped",
  Demo: CompensatingTransactionDemo,
  summary: "結果整合性の処理で途中のステップが失敗したとき、完了済みのステップの影響を打ち消す操作を、逆順・冪等・再試行可能な形で実行します。取り消せないステップには、業務上の別の修正で対応します。",
  objectives: [
    "同じ予約の失敗を、単純な取り消しと補償トランザクションで比較し、予約が残るかどうかを確認する。",
    "補償が完了済みのステップだけを逆順に取り消すこと、取り消せないメール送信には訂正メールのような補償が必要なことを確認する。",
    "補償が一時的に失敗しても、同じ補償 ID で再試行すれば効果が1回だけになること、上限を超えたら通知して人手の対応に引き継ぐことを確認する。",
  ],
  architecture: {
    description: "Azure Container Apps 上のオーケストレーターが、Azure Service Bus を介して各サービスへ命令を送ります。各ステップが成功するたびに、実行状態とその取り消し方を Azure Cosmos DB に記録し、失敗時はこの記録を読んで補償の命令を送ります。",
    nodes: [
      { name: "クライアント", role: "予約などの業務処理を依頼する" },
      { ...azureServices.containerApps, role: "ステップを順に実行するオーケストレーター。失敗したら再試行し、それでも進めないときに、記録済みの補償を逆順に送る", via: "処理の依頼" },
      { ...azureServices.serviceBus, role: "ステップと補償の命令を配送する。配信の再試行が上限に達したメッセージは配信不能キューへ移せる", via: "ステップ・補償の命令" },
      { ...azureServices.cosmosDb, role: "各ステップの実行状態と補償の手順を記録し、補償を失敗した地点から再開できるようにする", via: "状態と補償の記録" },
    ],
    response: "Azure のサービスが補償そのものを自動生成するわけではありません。何をどう取り消すかは業務ごとに設計し、補償の命令は何度届いても結果が変わらないように実装します。",
  },
  notes: [
    "補償は元の状態へのロールバックではなく、完了した作業を業務として打ち消す操作です。他の処理が同じデータを変更している可能性があるため、単純な上書きは避け、払い戻しの規定のような業務ルールも反映します。",
    "補償そのものも失敗します。各補償は冪等にして、同じ補償 ID で再試行しても効果が1回だけになるようにします。進捗を記録して失敗した地点から再開し、再試行の上限を超えたら詳細付きで通知して人手の対応に切り替えます。",
    "取り消せないステップ（メール送信、法的な効力のある操作など）があります。そうした不可逆なステップは、必要な検証がすべて成功した後に置き、置けない場合は訂正メールのような意味的な補償を用意します。",
    "補償は必ずしも元の厳密な逆順とは限らず、不整合に弱いデータストアを先に戻したり、並列に実行したりすることもあります。デモでは分かりやすさのため逆順に固定しています。",
    "一時的な失敗が大半で再試行だけで済む場合や、一時的な不整合を許容できない場合、1つの ACID トランザクションで済む場合は、このパターンを使いません。",
    <>関連パターン：複数サービスにまたがる業務処理全体の進め方は<a href="#/patterns/saga">Saga</a>、一時的な失敗への対処は<a href="#/patterns/retry">再試行</a>、状態の更新とメッセージ送信を確実に結び付ける<a href="#/patterns/transactional-outbox">トランザクショナルアウトボックス</a>。</>,
    "デモの回数や件数は相対的な仮想値で、Azure サービスの実測値ではありません。",
  ],
  references: [
    { label: "Microsoft Learn: 補償トランザクション パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/compensating-transaction" },
    { label: "Microsoft Learn: Service Bus の配信不能キュー", url: "https://learn.microsoft.com/ja-jp/azure/service-bus-messaging/service-bus-dead-letter-queues" },
    { label: "Microsoft Learn: 再試行パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/retry" },
  ],
  english: {
    summary: "When a step in an eventually consistent operation fails, undo the effects of completed steps with compensations that run in reverse order, are idempotent, and can be retried. Steps that cannot be undone need a different business-level fix.",
    objectives: [
      "Compare the same booking failure handled by a naive cancel and by a compensating transaction, and see whether bookings are left behind.",
      "See compensation undo only the completed steps in reverse order, and see that a sent email needs a compensation such as a correction email.",
      "See that retrying a compensation with the same compensation ID has its effect only once, and that past the limit it raises an alert and hands over to a person.",
    ],
    architecture: {
      description: "An orchestrator on Azure Container Apps sends commands to each service through Azure Service Bus. As each step succeeds, it records the execution state and how to undo the step in Azure Cosmos DB. On failure it reads those records and sends compensation commands.",
      nodes: [
        { name: "Client", role: "Requests a business operation such as a booking" },
        { ...azureServices.containerApps, role: "Orchestrator that runs the steps in order. It retries a failing step and, if it still can't proceed, sends the recorded compensations in reverse order", via: "Request" },
        { ...azureServices.serviceBus, role: "Delivers step and compensation commands. A message whose delivery attempts reach the limit can move to a dead-letter queue", via: "Step / compensation commands" },
        { ...azureServices.cosmosDb, role: "Records each step's state and how to compensate it, so compensation can resume from where it failed", via: "State and compensation records" },
      ],
      response: "No Azure service generates compensation for you. Design what to undo and how for each business operation, and implement compensation commands so that repeated delivery gives the same result.",
    },
    notes: [
      "Compensation is not a rollback to the original state; it is a business-level operation that counteracts the completed work. Other processes may have changed the same data, so avoid blind overwrites and apply business rules such as refund policies.",
      "Compensation can fail too. Make each compensation idempotent so that retrying with the same compensation ID has its effect once. Record progress to resume from the point of failure, and past the retry limit raise an alert with details and switch to manual handling.",
      "Some steps cannot be undone, such as sending an email or a legally binding action. Place such irreversible steps after all required validations succeed, and where that isn't possible provide a semantic compensation such as a correction email.",
      "Compensation does not always run in the exact reverse order. You might undo the more inconsistency-sensitive store first, or run some undo steps in parallel. The demo fixes reverse order for clarity.",
      "Do not use this pattern when most failures are transient and retry alone is enough, when temporary inconsistency is unacceptable, or when a single ACID transaction suffices.",
      <>Related patterns: <a href="#/patterns/saga">Saga</a> covers running the whole multi-service business operation, <a href="#/patterns/retry">Retry</a> handles transient failures, and <a href="#/patterns/transactional-outbox">Transactional Outbox</a> reliably ties a state update to sending a message.</>,
      "Attempt and item counts in the demo are relative, virtual values, not Azure service measurements.",
    ],
    references: [
      { label: "Microsoft Learn: Compensating Transaction pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/compensating-transaction" },
      { label: "Microsoft Learn: Service Bus dead-letter queues", url: "https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-dead-letter-queues" },
      { label: "Microsoft Learn: Retry pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/retry" },
    ],
  },
} satisfies Pattern;
