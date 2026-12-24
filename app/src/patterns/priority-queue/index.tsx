import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";

export const priorityQueuePattern = {
  id: "priority-queue",
  englishTitle: "Priority Queue",
  title: "優先キュー",
  category: "Asynchronous Processing",
  wave: 2,
  model: "stepped",
  loadDemo: () => import("./Demo").then(module => module.PriorityQueueDemo),
  summary: "到着順ではなく重要度順に処理し、緊急の作業をたまった作業より先に進めます。",
  objectives: [
    "同じ到着を、到着順に処理する場合と、優先度別のキューから高いほうを先に取り出す場合で比べる。",
    "バックログの後ろの緊急作業の待ち時間と、高優先度が続くときに低優先度が後回しになる飢餓、待ちが長い作業を引き上げる対策を確認する。",
  ],
  architecture: {
    description: "送信側が優先度を付けて Service Bus に送り、優先度ごとのキュー（またはトピックのサブスクリプション）に振り分けます。優先度ごとの Azure Functions が受信し、高優先度には多くのインスタンスを割り当てます。",
    nodes: [
      { name: "送信側アプリ", role: "作業に優先度（高・通常・低）を付けて送信" },
      { ...azureServices.serviceBus, role: "優先度ごとのキュー、またはフィルター付きサブスクリプションで作業を分けて保持", via: "優先度付きで送信" },
      { ...azureServices.functions, role: "優先度ごとのコンシューマー。高優先度側のスケール上限を高くして先に処理", via: "優先度別に受信" },
      { ...azureServices.applicationInsights, role: "優先度別の処理遅延とキューの深さを監視し、低優先度の飢餓を検知", via: "テレメトリを送信" },
    ],
    response: "Azure Service Bus → Azure Functions：高優先度のコンシューマーを多く、低優先度を少なくスケールさせる構成にすると、高優先度が先に処理されます。",
  },
  notes: [
    "全ての作業の重要度が同程度で、厳密な先入れ先出しが大切なときは向きません。優先度をまたいだ順序依存があり、並べ替えると結果が食い違う場合や、調整が複雑になる場合も避けます。",
    "Service Bus には、メッセージの優先度で取り出し順を決める仕組みはありません。Microsoft Learn のサンプルは、メッセージに Priority プロパティを付け、トピックのサブスクリプションの SQL フィルターで高・低に振り分けます。優先度ごとにキューを分ける構成でも実現できます。",
    "コンシューマーのプールを 1 つにして高優先度から取り出すと、高優先度が続く間、低優先度が後回しのままになり得ます。待ちが長い作業の優先度を引き上げる（エイジング）と飢餓を抑えられますが、その分、高優先度の待ちが増えます。",
    <>優先度ごとにキューとコンシューマーを分けると、高優先度側だけ多くスケールさせたり、障害を分離したりできます。キューの数に応じた料金や監視の手間が増えます。複数のコンシューマーで処理する考え方は<a href="#/patterns/competing-consumers">競合コンシューマー</a>を参照してください。</>,
    <>優先度は「10 秒以内に処理する」のように、明確な基準で定義します。到着が処理能力を超えるときは、<a href="#/patterns/queue-based-load-leveling">キューによる負荷平準化</a>と組み合わせて、バーストを吸収します。</>,
    "デモのワーカー数・待ち時間は仮想の単位とステップで、Azure の実測値や制限値ではありません。重複配信、リトライ、デッドレターは再現しません。",
  ],
  references: [
    { label: "Microsoft Learn: 優先度付きキュー パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/priority-queue" },
    { label: "Microsoft Learn: Service Bus キュー、トピック、サブスクリプション", url: "https://learn.microsoft.com/ja-jp/azure/service-bus-messaging/service-bus-queues-topics-subscriptions" },
    { label: "Microsoft Learn: Service Bus トピック フィルター", url: "https://learn.microsoft.com/ja-jp/azure/service-bus-messaging/topic-filters" },
  ],
  english: {
    summary: "Process work by importance instead of arrival order so urgent work moves ahead of a backlog.",
    objectives: [
      "Compare the same arrivals handled in arrival order with handling them from priority-specific queues, highest first.",
      "See the wait of urgent work behind a backlog, the starvation of low priority under sustained high priority, and the effect of promoting work that waited too long.",
    ],
    architecture: {
      description: "The producer sends work to Service Bus with a priority, which routes it to a queue per priority (or to topic subscriptions). Azure Functions consumers per priority receive it, with more instances for high priority.",
      nodes: [
        { name: "Producer app", role: "Sends work with a priority (high, normal, low)" },
        { ...azureServices.serviceBus, role: "Keeps work separated by priority in queues or filtered subscriptions", via: "Send with priority" },
        { ...azureServices.functions, role: "Consumers per priority; the high-priority side gets a higher scale limit so it runs first", via: "Receive per priority" },
        { ...azureServices.applicationInsights, role: "Monitors latency and queue depth per priority to spot low-priority starvation", via: "Send telemetry" },
      ],
      response: "Azure Service Bus → Azure Functions: scale the high-priority consumers out further and the low-priority ones less, so high-priority work is processed first.",
    },
    notes: [
      "It is a poor fit when all work has similar importance and strict first-in, first-out order matters. Avoid it too when work depends on order across priority levels, so reordering would give inconsistent results or need complex coordination.",
      "Service Bus has no mechanism that picks messages by priority. The Microsoft Learn sample adds a Priority property to each message and uses SQL filters on topic subscriptions to route it to a high or low subscription. Separate queues per priority work as well.",
      "With a single consumer pool that always reads the highest priority first, low priority can stay postponed for as long as high priority keeps arriving. Promoting work that has waited too long (aging) limits starvation, at the cost of longer high-priority waits.",
      <>Separate queues and consumers per priority let you scale only the high-priority side further and isolate failures, but add per-queue costs and monitoring effort. See <a href="#/patterns/competing-consumers">Competing Consumers</a> for processing a queue with several consumers.</>,
      <>Define priorities with clear criteria, such as processing within 10 seconds. When arrivals can exceed processing capacity, combine this with <a href="#/patterns/queue-based-load-leveling">Queue-Based Load Leveling</a> to absorb bursts.</>,
      "Worker counts and waits in the demo are virtual units and steps, not measured values or limits of Azure. Duplicate delivery, retries, and dead-lettering aren't reproduced.",
    ],
    references: [
      { label: "Microsoft Learn: Priority Queue pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/priority-queue" },
      { label: "Microsoft Learn: Service Bus queues, topics, and subscriptions", url: "https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-queues-topics-subscriptions" },
      { label: "Microsoft Learn: Service Bus topic filters", url: "https://learn.microsoft.com/en-us/azure/service-bus-messaging/topic-filters" },
    ],
  },
} satisfies Pattern;
