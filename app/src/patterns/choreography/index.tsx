import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";

export const choreographyPattern = {
  id: "choreography",
  title: "コレオグラフィー",
  englishTitle: "Choreography",
  category: "Asynchronous Processing",
  wave: 2,
  model: "stepped",
  summary: "中央のコントローラーなしに、各サービスがイベントに反応して次の処理を進める方式を、コントローラーが指揮する方式と比べます。",
  objectives: [
    "同じ注文フローを、コントローラーによる順次呼び出しと、イベントの連鎖で比べる。",
    "参加サービスの停止や追加が、中央の制御役の有無でどう違うかを確かめる。",
    "制御役がない代わりに、流れの追跡に相関 ID が必要になることを確認する。",
  ],
  loadDemo: () => import("./ChoreographyDemo").then(module => module.ChoreographyDemo),
  architecture: {
    description: "Service Bus のトピックをイベントバスにして、各サービスは自分のサブスクリプションからイベントを受け取ります。処理が終わった Functions は次のイベントを同じトピックへ発行し、制御役は置きません。",
    nodes: [
      { name: "クライアント", role: "注文を送信" },
      { ...azureServices.serviceBus, role: "トピックでイベントを配信し、サブスクリプションごとに未処理のメッセージを保持", via: "イベントを発行" },
      { ...azureServices.functions, role: "決済・在庫・出荷の各サービス。Service Bus トリガーで受信して処理", via: "サブスクリプションから受信" },
      { ...azureServices.applicationInsights, role: "相関 ID で各サービスのテレメトリをつなげ、流れを追跡", via: "テレメトリを送信" },
    ],
    response: "Azure Functions → Azure Service Bus：処理が成功すると、次のサービスが購読するイベントを同じトピックへ発行します。失敗した場合は失敗イベントを発行し、購読側が補償処理を行えます。",
  },
  notes: [
    "手順や条件分岐が多い複雑なフロー、サービス間の依存が循環するフロー、全体の結果を 1 か所で集約したいフローには向きません。流れを把握しにくくなるため、中央のオーケストレーションも検討します。",
    "全体を指揮する場所がないので、進行中の注文の全体像をどこかが持っているわけではありません。イベントに相関 ID を付け、分散トレースで追跡できるようにします。デモのイベントログも、相関 ID でイベントをつなげて読みます。",
    <>失敗もイベントで知らせ、購読したサービスが補償処理を実行できます。補償処理自体も失敗し得ます。補償の考え方は<a href="#/patterns/compensating-transaction">補償トランザクション</a>、長い業務の整合性は<a href="#/patterns/saga">サガ</a>を参照してください。</>,
    "at-least-once 配信やリトライで重複が起きうるため、購読側は冪等にします。順序が必要なら Service Bus のセッションなどを使い、イベントのスキーマ変更が購読側を壊さないよう互換性を保ちます。イベントが連鎖的に反応し続ける状況も防ぎます。",
    <>配信の基盤になる考え方は<a href="#/patterns/publisher-subscriber">パブリッシャー／サブスクライバー</a>です。イベント通知が中心なら Event Grid、サブスクリプションごとにメッセージを保持して処理を待たせたいなら Service Bus のトピックなど、用途に合わせて選びます。</>,
    "デモのステップ数・やり取りの数は仮想値で、Azure の実測値ではありません。コントローラー側は再試行しない前提で、呼び出しの失敗が注文の中断になります。",
  ],
  references: [
    { label: "Microsoft Learn: コレオグラフィー パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/choreography" },
    { label: "Microsoft Learn: Service Bus のキュー、トピック、サブスクリプション", url: "https://learn.microsoft.com/ja-jp/azure/service-bus-messaging/service-bus-queues-topics-subscriptions" },
    { label: "Microsoft Learn: Azure のメッセージング サービスの比較", url: "https://learn.microsoft.com/ja-jp/azure/event-grid/compare-messaging-services" },
    { label: "Microsoft Learn: Application Insights の分散トレース", url: "https://learn.microsoft.com/ja-jp/azure/azure-monitor/app/distributed-trace-data" },
  ],
  english: {
    summary: "Compare services that react to each other's events, with no central controller, against a controller that directs every step.",
    objectives: [
      "Compare the same order flow run by a controller's sequential calls and by a chain of events.",
      "See how a service outage or a new participant differs with and without a central coordinator.",
      "Confirm that, without a controller, following the flow needs correlation IDs.",
    ],
    architecture: {
      description: "A Service Bus topic acts as the event bus, and each service receives events from its own subscription. When a Functions app finishes, it publishes the next event to the same topic; there is no controller.",
      nodes: [
        { name: "Client", role: "Sends the order" },
        { ...azureServices.serviceBus, role: "Distributes events through a topic and holds unprocessed messages per subscription", via: "Publish event" },
        { ...azureServices.functions, role: "Payment, inventory, and shipping services that receive and process messages through Service Bus triggers", via: "Receive from subscription" },
        { ...azureServices.applicationInsights, role: "Joins each service's telemetry by correlation ID to trace the flow", via: "Send telemetry" },
      ],
      response: "Azure Functions → Azure Service Bus: on success, the service publishes the event that the next service subscribes to, on the same topic. On failure it publishes a failure event so subscribers can run compensating actions.",
    },
    notes: [
      "It is a poor fit for complex flows with many steps or branches, circular dependencies between services, or cases that need one place to consolidate the overall result. The flow becomes hard to follow, so consider central orchestration instead.",
      "With no place that directs the whole flow, nothing holds the full picture of an in-flight order. Attach a correlation ID to every event and trace with distributed tracing. The demo's event log is read the same way: by joining events on the correlation ID.",
      <>Failures are also announced as events, and subscribers can run compensating actions, which can fail too. See <a href="#/patterns/compensating-transaction">Compensating Transaction</a> for compensation and <a href="#/patterns/saga">Saga</a> for consistency across a long-running business operation.</>,
      "At-least-once delivery and retries can cause duplicates, so make consumers idempotent. Use features such as Service Bus sessions when ordering matters, keep event schema changes backward compatible, and guard against events that keep triggering each other.",
      <>The delivery model builds on <a href="#/patterns/publisher-subscriber">Publisher-Subscriber</a>. Choose per need: Event Grid for event notification, or a Service Bus topic when each subscription should hold messages until its consumer processes them.</>,
      "Steps and message counts in the demo are simulated, not Azure measurements. The controller lane assumes no retries, so a failed call stops the order.",
    ],
    references: [
      { label: "Microsoft Learn: Choreography pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/choreography" },
      { label: "Microsoft Learn: Service Bus queues, topics, and subscriptions", url: "https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-queues-topics-subscriptions" },
      { label: "Microsoft Learn: Compare Azure messaging services", url: "https://learn.microsoft.com/en-us/azure/event-grid/compare-messaging-services" },
      { label: "Microsoft Learn: Distributed tracing in Application Insights", url: "https://learn.microsoft.com/en-us/azure/azure-monitor/app/distributed-trace-data" },
    ],
  },
} satisfies Pattern;
