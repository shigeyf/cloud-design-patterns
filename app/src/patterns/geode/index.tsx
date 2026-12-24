import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";

export const geodePattern = {
  id: "geode",
  title: "ジオード",
  englishTitle: "Geode",
  category: "Reliability & Placement",
  wave: 5,
  model: "stepped",
  loadDemo: () => import("./Demo").then(module => module.GeodeDemo),
  summary: "同じ構成を複数の地域に置き、どの地域でもどのユーザーの要求も処理できるようにします。グローバルなルーターが最寄りの正常な地域へ要求を送り、データは地域間でレプリケーションします。",
  objectives: [
    "1 つのリージョンだけで処理する構成と、複数のジオードで処理する構成で、地域ごとのユーザーの遅延を比べる。",
    "リージョン障害のとき、ルーターがヘルスチェックで障害を検知して、残りのジオードへ振り替える流れを確認する。",
    "複数の地域で書き込みを受けるとき、レプリケーションの遅れと書き込みの競合を、アプリが考慮する必要があることを理解する。",
  ],
  architecture: {
    description: "Azure Front Door が、ヘルスプローブで正常と判断したオリジンのうち、ネットワークの遅延が小さいものへ要求を送ります。各リージョンには同じアプリケーション（ここでは App Service）を置き、どのジオードも要求を処理できます。データは複数の書き込みリージョンを設定した Azure Cosmos DB に置き、各リージョンで読み書きできます。書き込みは非同期に他のリージョンへレプリケーションされます。",
    nodes: [
      { ...azureServices.frontDoor, role: "グローバルな入口。遅延などのルーティング方法とヘルスプローブに基づき、要求を最寄りの正常なジオードへ送る" },
      { ...azureServices.appService, role: "各リージョンに同じ構成で置くアプリケーション層。どのジオードも、どのユーザーの要求も処理できる", via: "最寄りの正常なジオードへ要求を送信" },
      { ...azureServices.cosmosDb, role: "複数の書き込みリージョンを持つデータ層。各リージョンで読み書きでき、変更は非同期にレプリケーションされる", via: "ローカルのリージョンへ読み書き" },
    ],
    response: "ジオード → 利用者：応答は、要求が通った経路を逆にたどって返ります。",
  },
  notes: [
    "ジオードは、リージョンごとに構成一式を持つため、運用コストが増えます。複数の書き込みリージョンを持つデータ層も、単一リージョンより課金とレプリケーションの管理が増えます。遅延や可用性の要件が、それに見合うかを判断します。",
    <>データの所在地に関する規制などで、データを特定の地域に置かなければならない場合は向きません。その場合は、ユーザーやテナントごとに受け持つ構成を分ける<a href="#/patterns/deployment-stamps">デプロイメントスタンプ</a>を検討します。1 つのリージョンで足りる負荷や、セッションやデータが特定のリージョンに縛られる処理にも向きません。</>,
    "地域間のレプリケーションは結果整合性です。ジオードごとに、レプリケーション中は異なる版のデータが見える場合があります。アプリは、レプリケーションの遅れに依存しないこと、ユーザーの要求をなるべく同じジオードで処理すること（ローカルの処理を維持）を前提に設計します。",
    "複数の地域で同じ項目へ同時に書き込むと、競合します。Azure Cosmos DB の既定は最終書き込み優先で、タイムスタンプが最も新しい書き込みが残るため、もう一方は失われます。残したい更新があるときは、カスタムの競合解決や、競合しないデータモデルをアプリで設計します。",
    "あるジオードが止まると、そのジオードが受けていた負荷を残りのジオードが引き受けます。引き継ぎに耐える容量を確保し、リージョン障害の想定でフェールオーバーを実際にテストします。ルーターの検知にも遅れがあるため、検知するまでの間に送られた要求は失敗します。",
    "ジオードは、あらゆる依存先から独立しているわけではありません。リージョンをまたいで共有する依存先（ID 基盤や共有の設定など）が止まると、すべてのジオードに影響します。ルーターやデータ層が単一障害点にならないように設計します。",
    <>リージョンの障害を検知するには、<a href="#/patterns/health-endpoint-monitoring">ヘルスエンドポイント監視</a>で、ルーターが依存先まで含めた状態を判断できるようにします。</>,
    "デモの遅延、周期、レプリケーションの時間は、相対的な仮想値です。Azure での実測値や、フェールオーバー時間・整合性の保証を示すものではありません。競合を最終書き込み優先で解決する挙動は、教材上の単純化です。",
  ],
  references: [
    { label: "Microsoft Learn: Geode pattern（英語）", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/geodes" },
    { label: "Microsoft Learn: Azure Cosmos DB のマルチリージョン書き込み", url: "https://learn.microsoft.com/ja-jp/azure/cosmos-db/multi-region-writes" },
    { label: "Microsoft Learn: Azure Front Door のトラフィック ルーティング方法", url: "https://learn.microsoft.com/ja-jp/azure/frontdoor/routing-methods" },
  ],
  english: {
    summary: "Place the same deployment in several regions so that any region can serve any user's request. A global router sends each request to the nearest healthy region, and data is replicated between regions.",
    objectives: [
      "Compare per-region user latency between a single-region setup and a setup with several geodes.",
      "See how the router detects a regional outage through health checks and redirects traffic to the remaining geodes.",
      "Understand that, when writes are accepted in several regions, the application must handle replication lag and write conflicts.",
    ],
    architecture: {
      description: "Azure Front Door sends requests to the origin with the lowest network latency among those that health probes report healthy. Each region runs the same application (App Service here), so any geode can serve a request. The data lives in Azure Cosmos DB with multiple write regions, so each region can read and write, and writes replicate asynchronously to the other regions.",
      nodes: [
        { ...azureServices.frontDoor, role: "Global entry point. Uses a routing method such as latency, plus health probes, to send requests to the nearest healthy geode" },
        { ...azureServices.appService, role: "The application tier, deployed identically in every region. Any geode can serve any user's request", via: "Send the request to the nearest healthy geode" },
        { ...azureServices.cosmosDb, role: "A data tier with multiple write regions. Each region reads and writes, and changes replicate asynchronously", via: "Read and write in the local region" },
      ],
      response: "Geode to user: the response returns along the path the request took.",
    },
    notes: [
      "Geodes need a full deployment in every region, so the cost of running the solution rises. A data tier with several write regions also adds billing and replication to manage compared with a single region. Decide whether your latency and availability requirements justify that.",
      <>It is not suited to cases where data must stay in specific locations, for example because of data residency regulations. Consider <a href="#/patterns/deployment-stamps">Deployment Stamps</a>, where each deployment serves its own subset of users or tenants. It is also not suited to workloads that one region can handle, or to sessions and data tied to a single region.</>,
      "Replication between regions is eventually consistent. While data replicates, different geodes can show different versions. Design the application so that it does not depend on replication lag, and keep a user's requests on the same geode where possible (keep traffic local).",
      "Concurrent writes to the same item in several regions conflict. Azure Cosmos DB defaults to last write wins, where the write with the latest timestamp is kept and the other is lost. If you need to keep updates, design custom conflict resolution or a data model that avoids conflicts in the application.",
      "When a geode goes down, the remaining geodes take over its load. Reserve enough capacity to absorb it, and test failover by simulating a regional outage. The router also needs time to detect the failure, and requests sent in the meantime fail.",
      "Geodes are not independent of everything. A dependency shared across regions, such as an identity platform or shared configuration, affects every geode when it fails. Design so that the router and the data tier are not single points of failure.",
      <>To detect a regional failure, use <a href="#/patterns/health-endpoint-monitoring">Health Endpoint Monitoring</a> so that the router can judge health including dependencies.</>,
      "The latency, step and replication-time values in the demo are relative, virtual values. They are not Azure measurements or guarantees of failover time or consistency. Resolving conflicts by last write wins is a simplification for teaching.",
    ],
    references: [
      { label: "Microsoft Learn: Geode pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/geodes" },
      { label: "Microsoft Learn: Multi-region writes in Azure Cosmos DB", url: "https://learn.microsoft.com/en-us/azure/cosmos-db/multi-region-writes" },
      { label: "Microsoft Learn: Azure Front Door traffic routing methods", url: "https://learn.microsoft.com/en-us/azure/frontdoor/routing-methods" },
    ],
  },
} satisfies Pattern;
