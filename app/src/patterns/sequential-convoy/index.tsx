import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";

export const sequentialConvoyPattern = {
  id: "sequential-convoy",
  title: "シーケンシャルコンボイ",
  englishTitle: "Sequential Convoy",
  category: "Asynchronous Processing",
  wave: 2,
  model: "stepped",
  loadDemo: () => import("./ConvoyDemo").then(module => module.ConvoyDemo),
  summary: "関連するメッセージだけを順序どおりに処理し、無関係なグループは並列に処理します。セッションなしの処理と、グループ単位で順序を保つ処理を比べます。",
  objectives: [
    "交互に届く複数グループのメッセージを、順序の保証がない処理・単一コンシューマー・セッション付きの処理で比べる。",
    "遅いメッセージやコンシューマーの停止が、グループ単位に閉じることと、再配信される処理を冪等にする必要があることを確かめる。",
  ],
  architecture: {
    description: "プロデューサーはグループのキー（たとえば注文 ID）をセッション ID にして送信します。セッション対応のキューでは、1 つのセッションをロックして受信できるのは同時に 1 つのコンシューマーだけで、メッセージはセッション内で順に届きます。",
    nodes: [
      { name: "プロデューサー", role: "関連するメッセージに同じセッション ID（グループのキー）を付けて送り、処理は待たない" },
      { ...azureServices.serviceBus, role: "セッションを有効にしたキュー（またはサブスクリプション）。セッション ID ごとに順序を保ち、1 つのセッションは同時に 1 つの受信側にだけロックされる", via: "セッション ID 付きで送信" },
      { ...azureServices.functions, role: "セッションを有効にした Service Bus トリガーで受信する。グループ内は順に処理し、別のグループは別のインスタンスが並列に処理する", via: "セッションをロックして受信" },
      { ...azureServices.cosmosDb, role: "注文などの処理結果と状態を保存する。再配信に備えて、同じメッセージを 2 回処理しても結果が変わらないようにする", via: "結果を保存" },
    ],
  },
  notes: [
    <>順序が必要な範囲がなければ、セッションは不要です。単純で並列度も高い<a href="#/patterns/competing-consumers">競合コンシューマー</a>で足ります。1 つのグループにメッセージが集中すると、そのグループは直列に処理されるため、並列度はグループの数と偏りに左右されます。</>,
    "グループのキー（セッション ID）はプロデューサーが正しく付けます。粗すぎると並列度が下がり、必要な順序の範囲を超えて待たせます。細かすぎると、本来必要な順序が守られません。",
    "コンシューマーが停止してセッションのロックが切れると、別のコンシューマーがそのセッションを引き継ぎます。完了を報告する前のメッセージは再配信されるため、少なくとも 1 回の配信になります。処理は冪等にし、ロックの期間や更新も処理時間に合わせて調整します。",
    "処理に失敗し続けるメッセージ（毒メッセージ）は、同じセッションの後続メッセージを止めます。配信回数の上限に達するとデッドレターキューに移ってセッションは進みますが、そのメッセージを飛ばしてよいかは業務で判断し、監視と再処理の手順を用意します。",
    <>メッセージの優先度で追い越すと、同じグループの順序の前提が崩れます。順序が必要なグループでは、<a href="#/patterns/priority-queue">優先度付きキュー</a>の考え方をグループの内側には持ち込まず、グループ同士の優先度として扱います。</>,
    "デモのステップ数・件数・コンシューマー数は仮想値です。Azure の性能や課金の実測値ではなく、ロックの期間などの実際の既定値とは一致しません。",
  ],
  references: [
    { label: "Microsoft Learn: シーケンシャル コンボイ パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/sequential-convoy" },
    { label: "Microsoft Learn: Service Bus メッセージ セッション", url: "https://learn.microsoft.com/ja-jp/azure/service-bus-messaging/message-sessions" },
    { label: "Microsoft Learn: Azure Functions の Service Bus トリガー", url: "https://learn.microsoft.com/ja-jp/azure/azure-functions/functions-bindings-service-bus-trigger" },
  ],
  english: {
    summary: "Process only related messages in order and unrelated groups in parallel. Compare processing without sessions with processing that keeps order per group.",
    objectives: [
      "Compare interleaved messages from several groups under unordered competing consumers, a single consumer, and sessions.",
      "See that a slow message or a consumer failure stays within its group, and that redelivered work must be idempotent.",
    ],
    architecture: {
      description: "The producer sends each message with the group key (for example an order ID) as its session ID. On a session-enabled queue only one consumer at a time can lock and receive a given session, and its messages arrive in order within it.",
      nodes: [
        { name: "Producer", role: "Sends related messages with the same session ID (the group key) and does not wait for processing" },
        { ...azureServices.serviceBus, role: "A session-enabled queue (or subscription). It keeps order per session ID and a session is locked by only one receiver at a time", via: "Send with session ID" },
        { ...azureServices.functions, role: "Receives with a session-enabled Service Bus trigger. It processes a group in order while other instances process other groups in parallel", via: "Lock session and receive" },
        { ...azureServices.cosmosDb, role: "Stores results and state such as order status. Processing a message twice must not change the result, because of redelivery", via: "Store result" },
      ],
    },
    notes: [
      <>Without an ordering requirement you don't need sessions. <a href="#/patterns/competing-consumers">Competing Consumers</a> is simpler and more parallel. If messages concentrate in one group, that group is processed serially, so parallelism depends on the number and skew of groups.</>,
      "The producer must set the group key (session ID) correctly. Too coarse and parallelism drops and messages wait beyond the order you need. Too fine and the order you do need is not kept.",
      "If a consumer stops and its session lock expires, another consumer takes over the session. A message that had not been reported complete is delivered again, so delivery is at least once. Make processing idempotent and tune lock duration or renewal to your processing time.",
      "A message that keeps failing (a poison message) blocks later messages in the same session. When it reaches the delivery limit it moves to the dead-letter queue and the session continues, but decide per business case whether it can be skipped, and prepare monitoring and a reprocessing path.",
      <>Letting messages overtake by priority breaks the ordering assumption within a group. For groups that need order, don't bring <a href="#/patterns/priority-queue">Priority Queue</a> ideas inside the group; apply priority between groups instead.</>,
      "Steps, counts, and consumers in the demo are virtual values. They are not Azure performance or billing measurements, and they don't match real lock-duration defaults.",
    ],
    references: [
      { label: "Microsoft Learn: Sequential Convoy pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/sequential-convoy" },
      { label: "Microsoft Learn: Service Bus message sessions", url: "https://learn.microsoft.com/en-us/azure/service-bus-messaging/message-sessions" },
      { label: "Microsoft Learn: Azure Functions Service Bus trigger", url: "https://learn.microsoft.com/en-us/azure/azure-functions/functions-bindings-service-bus-trigger" },
    ],
  },
} satisfies Pattern;
