import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";

export const pipesAndFiltersPattern = {
  id: "pipes-and-filters",
  title: "パイプとフィルター",
  englishTitle: "Pipes and Filters",
  category: "Asynchronous Processing",
  wave: 2,
  model: "stepped",
  loadDemo: () => import("./PipesDemo").then(module => module.PipesDemo),
  summary: "複雑な処理を独立したフィルターに分け、パイプ（キュー）でつなぎます。段階ごとの並行処理と、遅い段階だけのスケールアウトを比べます。",
  objectives: [
    "全段階を 1 つにまとめた処理と、フィルターをパイプでつないだ処理を、同じ到着で比べる。",
    "最も遅いフィルターの手前のパイプが膨らむことと、その段階だけを増強すれば足りることを確かめる。",
  ],
  architecture: {
    description: "Service Bus のキューが、フィルター間をつなぐパイプになります。各フィルターは Azure Functions の関数で、入力キューから受け取って処理し、結果を次のキューへ送ります。",
    nodes: [
      { name: "プロデューサー", role: "処理対象のメッセージを送り、完了は待たない" },
      { ...azureServices.serviceBus, role: "フィルターの間をつなぐパイプ（キュー）。段階ごとに 1 つ", via: "メッセージを送信" },
      { ...azureServices.functions, role: "フィルター。Service Bus トリガーで入力パイプから受け取り、出力バインドで次のパイプへ渡す。段階ごとに独立して実行・スケールできる", via: "受信して処理" },
      { ...azureServices.storageAccounts, role: "大きなデータ本体を保存し、メッセージには参照だけを載せる（クレームチェック）", via: "データを読み書き" },
    ],
  },
  notes: [
    "同期的な要求・応答が必要な場合、責務ごとに段階を分けられない場合、複数の段階をまたぐ単一の原子的トランザクションが必要な場合には向きません。段階間の受け渡しのオーバーヘッドが処理本体より大きいときも、分けるメリットは薄れます。",
    "フィルターが結果を次のパイプへ送った後、完了を報告する前に失敗すると、再試行で同じ結果がもう一度送られることがあります。Service Bus の重複検出を使っても、各フィルターは冪等に作ります。",
    "一時的な障害は、待機と回数の上限を付けて段階ごとに再試行します。それでも失敗するメッセージは、その段階のデッドレターキューなどへ退避して後続の処理を止めないようにし、追跡 ID をログに残して、どの段階で失敗したかをたどれるようにします。",
    <>各パイプの滞留数と最古メッセージの待ち時間を監視し、膨らんでいるパイプの先のフィルターだけを増強します。同じパイプから複数のインスタンスが受け取る形は<a href="#/patterns/competing-consumers">競合コンシューマー</a>、急な増加をパイプで吸収する考え方は<a href="#/patterns/queue-based-load-leveling">キューによる負荷平準化</a>と同じです。ただし、下流が増えた負荷を処理できる範囲に限ります。</>,
    "モノリスもコピーを増やして並列化できますが、その場合は全段階が一緒に増えます。デモでは比較を単純にするためモノリスを 1 ワーカーとし、ワーカー数も表示しています。",
    <>後段の失敗で前段の効果を取り消す必要があるときは、<a href="#/patterns/saga">サガ</a>のように補償処理を設計します。パイプライン全体を 1 つのトランザクションとして巻き戻すものではありません。並列インスタンスや再試行で完了順が入れ替わるため、順序が重要なら<a href="#/patterns/sequential-convoy">シーケンシャルコンボイ</a>のようにグループ単位で順序を保ちます。</>,
    "デモのステップ数・件数・ワーカー数は仮想値です。Azure の性能や課金の実測値ではなく、メッセージの受け渡しの遅延は含みません。",
  ],
  references: [
    { label: "Microsoft Learn: パイプとフィルターのパターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/pipes-and-filters" },
    { label: "Microsoft Learn: Service Bus のキュー、トピック、サブスクリプション", url: "https://learn.microsoft.com/ja-jp/azure/service-bus-messaging/service-bus-queues-topics-subscriptions" },
    { label: "Microsoft Learn: Azure Functions の Service Bus バインド", url: "https://learn.microsoft.com/ja-jp/azure/azure-functions/functions-bindings-service-bus" },
  ],
  english: {
    summary: "Split complex processing into independent filters connected by pipes (queues). Compare stage-by-stage concurrency and scaling out only the slow stage.",
    objectives: [
      "Compare one processor that runs every stage with filters connected by pipes, under the same arrivals.",
      "See the pipe in front of the slowest filter grow, and that only that stage needs more capacity.",
    ],
    architecture: {
      description: "Service Bus queues act as the pipes between filters. Each filter is an Azure Functions function that receives from its input queue, does its work, and sends the result to the next queue.",
      nodes: [
        { name: "Producer", role: "Sends messages to process and does not wait for completion" },
        { ...azureServices.serviceBus, role: "Pipes (queues) between the filters, one per stage", via: "Send message" },
        { ...azureServices.functions, role: "The filters. A Service Bus trigger receives from the input pipe and an output binding passes the result to the next pipe. Each filter runs and scales independently", via: "Receive and process" },
        { ...azureServices.storageAccounts, role: "Holds large payloads so messages carry only a reference (claim check)", via: "Read and write data" },
      ],
    },
    notes: [
      "The pattern is a poor fit when you need synchronous request-response, when the work can't be split into stages with separate responsibilities, or when you need a single atomic transaction across stages. It also loses its benefit when handing data between stages costs more than the work itself.",
      "A filter can send its result to the next pipe and then fail before reporting that it finished. The retry then sends the same result again. Even with Service Bus duplicate detection, make each filter idempotent.",
      "Retry transient failures per stage with a delay and a limit. Move messages that still fail to a dead-letter queue for that stage so later work continues, and log a tracking ID so you can see which stage failed.",
      <>Monitor each pipe's depth and the age of its oldest message, and add capacity only to the filter after the pipe that is growing. Several instances receiving from one pipe is the <a href="#/patterns/competing-consumers">Competing Consumers</a> pattern, and absorbing a surge in a pipe is the idea behind <a href="#/patterns/queue-based-load-leveling">Queue-Based Load Leveling</a>. Add instances only as far as downstream systems can handle the extra load.</>,
      "A monolith can also be copied to run in parallel, but then every stage scales together. The demo keeps the monolith at one worker to keep the comparison simple and shows the worker count.",
      <>If a later failure requires undoing the effects of earlier stages, design compensation as in the <a href="#/patterns/saga">Saga</a> pattern. It does not roll the pipeline back as a single transaction. Parallel instances and retries can reorder completions, so if order matters, preserve it per group as in <a href="#/patterns/sequential-convoy">Sequential Convoy</a>.</>,
      "Steps, counts, and workers in the demo are virtual values. They are not Azure performance or billing measurements and exclude message-handoff latency.",
    ],
    references: [
      { label: "Microsoft Learn: Pipes and Filters pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/pipes-and-filters" },
      { label: "Microsoft Learn: Service Bus queues, topics, and subscriptions", url: "https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-queues-topics-subscriptions" },
      { label: "Microsoft Learn: Azure Functions Service Bus bindings", url: "https://learn.microsoft.com/en-us/azure/azure-functions/functions-bindings-service-bus" },
    ],
  },
} satisfies Pattern;
