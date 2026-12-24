import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";

export const bulkheadPattern = {
  id: "bulkhead",
  title: "バルクヘッド",
  englishTitle: "Bulkhead",
  category: "Reliability & Placement",
  wave: 5,
  model: "stepped",
  loadDemo: () => import("./Demo").then(module => module.BulkheadDemo),
  summary: "処理用の枠を分け、負荷や処理遅延が別のワークロードに波及しにくくします。",
  objectives: [
    "合計枠数を増やさずに、共用プールと専用プールで重要処理の順番待ちを比較する。",
    "両方の仕事量や処理時間、重要処理への割り当てを変え、空き枠と待ち時間のトレードオフを確認する。",
  ],
  architecture: {
    description: "この構成例では、App Service 上の振り分け API が通常処理と重要処理を別々のコンテナーアプリに送ります。同時実行枠を分けることで、通常処理が混んでも重要処理の枠を確保できます。",
    nodes: [
      { ...azureServices.appService, role: "振り分け API が処理の種類を判定" },
      { ...azureServices.containerApps, role: "アプリごとに同時実行枠と接続プールを管理", via: "種類別に振り分け", pools: ["通常処理アプリ", "重要処理アプリ"] },
      { ...azureServices.sqlDatabase, role: "両方のアプリが共有するため、接続・処理容量を別途管理", via: "データ要求" },
    ],
    response: "ワーカーの結果を API 経由で返します。片方のプールが混んでも、もう片方は割り当てられた枠を使えます。",
  },
  notes: [
    "振り分けの実現方法：HTTP 要求を条件別に送るなら、Azure API Management の choose と set-backend-service ポリシーで、URL やヘッダーに応じて通常用・重要用のバックエンドを選べます。",
    "URL パスで種類を区別できるなら、Azure Application Gateway のパスベースルーティングで、/normal/* と /critical/* を別々のバックエンドプールに送れます。",
    "業務データを参照するなど複雑な判定が必要なら、この構成例のように App Service などに振り分け API を実装し、判定結果に応じて専用の処理先を呼び出します。",
    "非同期処理なら、Azure Service Bus のトピックとサブスクリプションフィルターで、メッセージのプロパティに応じて通常用・重要用に配信し、それぞれ専用ワーカーで処理できます。",
    "振り分け先には、ワークロードごとの同時実行枠・接続プール・必要な計算資源を割り当てます。振り分けの設定と処理容量の分離を組み合わせてバルクヘッドを実現します。",
    "専用枠は空いても他の処理に回せません。分離したプールの運用や、使われない予約容量にコストがかかります。",
    "プールを分けても、データベースなど共通の依存先に障害や過負荷があれば両方に影響します。必要に応じて依存先も分離し、キューに上限を設けます。",
    "デモの枠数・秒数は比較用です。Azure の容量、障害時の挙動、料金を示すものではありません。",
  ],
  references: [
    { label: "Microsoft Learn: バルクヘッド パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/bulkhead" },
    { label: "Microsoft Learn: API Management の set-backend-service ポリシー", url: "https://learn.microsoft.com/ja-jp/azure/api-management/set-backend-service-policy" },
    { label: "Microsoft Learn: Application Gateway の URL パスベースルーティング", url: "https://learn.microsoft.com/ja-jp/azure/application-gateway/url-route-overview" },
    { label: "Microsoft Learn: Service Bus のサブスクリプションフィルター", url: "https://learn.microsoft.com/ja-jp/azure/service-bus-messaging/service-bus-filter-examples" },
  ],
  english: {
    summary: "Partition processing capacity so overload and slow jobs in one workload are less likely to affect another.",
    objectives: [
      "Compare how long critical work queues in a shared pool and separate pools without adding capacity.",
      "Change both workloads' demand and job duration as well as the critical reservation to see the trade-off between idle slots and wait time.",
    ],
    architecture: {
      description: "In this example, a routing API on App Service sends normal and critical requests to separate container apps. Normal traffic can fill its own pool without using the slots reserved for critical work.",
      nodes: [
        { ...azureServices.appService, role: "Hosts the routing API that classifies incoming work" },
        { ...azureServices.containerApps, role: "Each app has its own concurrency limit and connection pool", via: "Route by work type", pools: ["Normal workload app", "Critical workload app"] },
        { ...azureServices.sqlDatabase, role: "Shared by both apps; manage its connection and processing capacity separately", via: "Data requests" },
      ],
      response: "The API returns the workers' results. A busy pool does not take away the slots reserved for the other pool.",
    },
    notes: [
      "Routing options: for conditional HTTP routing, Azure API Management's choose and set-backend-service policies can select normal or critical backends based on the URL or request headers.",
      "If URL paths identify the workload, Azure Application Gateway's path-based routing can send /normal/* and /critical/* to separate backend pools.",
      "For complex decisions such as consulting business data, implement a routing API on App Service or another host, as in this example, and call the dedicated backend selected by that decision.",
      "For asynchronous work, Azure Service Bus topics and subscription filters can route messages by their properties to normal and critical subscriptions, each processed by dedicated workers.",
      "Assign each workload its own concurrency limits, connection pools, and the compute resources it needs. Combining routing with partitioned processing capacity implements the bulkhead.",
      "A pool cannot borrow idle slots from the other. Operating separate pools and reserving capacity that can sit idle both carry a cost.",
      "A shared dependency such as a database can still fail or overload and affect both pools. Isolate dependencies where needed and bound queues.",
      "Slots and seconds in this demo illustrate the comparison; they are not Azure capacity, failure behavior, or pricing.",
    ],
    references: [
      { label: "Microsoft Learn: Bulkhead pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/bulkhead" },
      { label: "Microsoft Learn: API Management set-backend-service policy", url: "https://learn.microsoft.com/en-us/azure/api-management/set-backend-service-policy" },
      { label: "Microsoft Learn: Application Gateway URL path-based routing", url: "https://learn.microsoft.com/en-us/azure/application-gateway/url-route-overview" },
      { label: "Microsoft Learn: Service Bus subscription filters", url: "https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-filter-examples" },
    ],
  },
} satisfies Pattern;
