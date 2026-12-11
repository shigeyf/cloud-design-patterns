import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";
import { PublisherSubscriberDemo } from "./Demo";

export const publisherSubscriberPattern = {
  id: "publisher-subscriber",
  title: "発行・サブスクライブ",
  englishTitle: "Publisher-Subscriber",
  category: "Asynchronous Processing",
  wave: 1,
  model: "stepped",
  Demo: PublisherSubscriberDemo,
  summary: "イベントをトピックに 1 回発行し、複数の購読者へ非同期に配信します。購読者を直接呼び出す方式と比べます。",
  objectives: [
    "パブリッシャーが購読者の数や状態を知らなくても、イベントを複数の購読者に届けられることを確認する。",
    "購読者の一時停止や追加が、直接呼び出しではイベントの欠落や改修を招き、トピックでは起きにくいことを確認する。",
  ],
  architecture: {
    description: "発行元は Service Bus のトピックにイベントを 1 回送ります。購読者ごとのサブスクリプションがコピーを保持し、Azure Functions と Azure Logic Apps がそれぞれ独立して受信します。",
    nodes: [
      { name: "発行元アプリ", role: "イベントをトピックに 1 回だけ発行" },
      { ...azureServices.serviceBus, role: "トピックがイベントを受け取り、サブスクリプションごとにコピーを保持して配信", via: "イベントを発行" },
      { ...azureServices.functions, role: "在庫更新など、自分のサブスクリプションからイベントを受信して処理", via: "購読者 A のサブスクリプション" },
      { ...azureServices.logicApps, role: "通知の送信など、別のサブスクリプションからイベントを受信して処理", via: "購読者 B のサブスクリプション" },
    ],
    response: "各購読者は自分のペースで処理し、完了を Service Bus に通知します。発行元は購読者の処理結果を待ちません。",
  },
  notes: [
    "配信は購読者ごとに独立しますが、既定では順序の保証や厳密に 1 回だけの配信を前提にできません。購読者側で重複を検出するか、冪等に処理します。",
    "サブスクリプションが作られる前に発行されたイベントは、そのサブスクリプションには届きません。過去のイベントが必要なら、別途保管するか、再生できる基盤を選びます。",
    "停止し続ける購読者のサブスクリプションには、メッセージが溜まり続けます。有効期限（TTL）、デッドレター、滞留件数の監視を設計します。",
    <>購読者ごとに複数のインスタンスで処理を分担する場合は、各サブスクリプションの中で<a href="#/patterns/competing-consumers">競合コンシューマー</a>を使います。キューを 1 つの購読者の中に置くだけで足りるなら、<a href="#/patterns/queue-based-load-leveling">キューによる負荷平準化</a>で十分です。</>,
    "使わない場面：発行元が結果を同期的に必要とするとき、または購読者が 1 件だけで将来も増えないときは、トピックを挟む複雑さに見合いません。",
    "デモのステップは仮想的な時間で、配信速度や停止の長さは固定の仮定です。Azure の実測値を示すものではありません。",
  ],
  references: [
    { label: "Microsoft Learn: 発行者-購読者パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/publisher-subscriber" },
    { label: "Microsoft Learn: Service Bus のキュー、トピック、サブスクリプション", url: "https://learn.microsoft.com/ja-jp/azure/service-bus-messaging/service-bus-queues-topics-subscriptions" },
  ],
  english: {
    summary: "Publish an event to a topic once and deliver it asynchronously to many subscribers. Compare this with calling each subscriber directly.",
    objectives: [
      "See that the publisher can reach several subscribers without knowing how many there are or what state they are in.",
      "See how pausing or adding a subscriber causes lost events and publisher changes with direct calls, but not with a topic.",
    ],
    architecture: {
      description: "The publisher sends each event to a Service Bus topic once. A subscription per subscriber keeps its own copy, and Azure Functions and Azure Logic Apps each receive independently.",
      nodes: [
        { name: "Publisher app", role: "Publishes each event to the topic exactly once" },
        { ...azureServices.serviceBus, role: "Topic that receives events and keeps and delivers a copy per subscription", via: "Publish event" },
        { ...azureServices.functions, role: "Receives events from its own subscription and processes them, for example to update stock", via: "Subscription for subscriber A" },
        { ...azureServices.logicApps, role: "Receives events from a different subscription and processes them, for example to send notifications", via: "Subscription for subscriber B" },
      ],
      response: "Each subscriber processes at its own pace and settles the message with Service Bus. The publisher does not wait for subscriber results.",
    },
    notes: [
      "Delivery is independent per subscriber, but by default you cannot assume ordering or exactly-once delivery. Detect duplicates in the subscriber or process idempotently.",
      "Events published before a subscription exists never reach it. If you need history, store events separately or choose a platform that can replay.",
      "A subscription for a subscriber that stays down keeps accumulating messages. Design time-to-live, dead-lettering, and monitoring of the backlog.",
      <>If one subscriber needs several instances to share the work, use <a href="#/patterns/competing-consumers">Competing Consumers</a> inside that subscription. If you only need a buffer in front of a single consumer, <a href="#/patterns/queue-based-load-leveling">Queue-Based Load Leveling</a> is enough.</>,
      "When not to use it: if the publisher needs the result synchronously, or there is only one subscriber and never will be more, a topic adds complexity without benefit.",
      "Demo steps are virtual time. Delivery speed and outage length are fixed assumptions, not Azure measurements.",
    ],
    references: [
      { label: "Microsoft Learn: Publisher-Subscriber pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/publisher-subscriber" },
      { label: "Microsoft Learn: Service Bus queues, topics, and subscriptions", url: "https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-queues-topics-subscriptions" },
    ],
  },
} satisfies Pattern;
