import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";

export const shardingPattern = {
  id: "sharding",
  title: "シャーディング",
  englishTitle: "Sharding",
  category: "Data & Consistency",
  wave: 4,
  model: "stepped",
  loadDemo: () => import("./Demo").then(module => module.ShardingDemo),
  summary: "データを水平分割し、分割キーで決まるシャードに保存します。1つのストアでは扱えない容量と負荷を複数のストアに分けます。",
  objectives: [
    "同じ要求列を、単一のデータストアと複数のシャードに送り、処理能力を超えた要求の数を比較する。",
    "ホットキーや増え続ける ID のように分割キーが偏ると、特定のシャードだけが溢れることを確認する。",
    "ハッシュと範囲の分割方式を切り替え、負荷の分散と範囲検索のしやすさのトレードオフを理解する。",
  ],
  architecture: {
    description: "Azure App Service 上のアプリが、要求に含まれる分割キーから担当するシャードを決めます。Azure Cosmos DB では、パーティション キーに基づいてデータが論理パーティションに分かれ、サービスが物理パーティションへ配置します。Azure SQL Database では、複数のデータベースをシャードとして使い、Elastic Database クライアント ライブラリのシャード マップでキーとデータベースを対応付けられます。",
    nodes: [
      { name: "クライアント", role: "分割キー（テナント ID など）を含む要求を送る" },
      { ...azureServices.appService, role: "分割キーからシャードを決めて要求を振り分ける", via: "HTTP 要求" },
      { ...azureServices.cosmosDb, role: "パーティション キーでデータを分割し、物理パーティションへ配置する", via: "パーティション キー" },
      { ...azureServices.sqlDatabase, role: "データベースごとにシャードを持ち、シャード マップでキーと対応付ける", via: "シャード マップによる接続先の決定" },
    ],
    response: "アプリが担当シャードの結果をクライアントに返します。複数のシャードにまたがるクエリは、アプリ側で集約する必要があります。",
  },
  notes: [
    "分割キーの選択が最も重要です。値が偏る、特定のキーにアクセスが集中する、増え続ける値を範囲で分割する、といった場合に、特定のシャードだけが高負荷になります。シャードを増やしても、同じキーの負荷は分散しません。",
    "ハッシュは負荷を散らしやすい一方で、「直近の範囲を一覧する」ような範囲検索が複数のシャードにまたがります。範囲は範囲検索に向きますが、偏りが出やすくなります。",
    "シャードをまたぐ結合、集計、トランザクションは難しくなります。必要なら、検索用の別の表を持つ、または結果を事前に集計して保持します。シャードの追加や再配置では、データの移動と、その間の整合性の管理が必要です。",
    "1つのストアで容量と負荷に収まるうちは、シャーディングを避けるほうが単純です。まず、スケールアップ、キャッシュ、読み取りレプリカなどで足りるかを検討します。",
    <>関連パターン：シャードをまたぐ検索のための<a href="#/patterns/index-table">インデックステーブル</a>、集計結果をあらかじめ作る<a href="#/patterns/materialized-view">マテリアライズドビュー</a>。</>,
    "デモの件数、負荷、能力は相対的な仮想値で、Azure サービスの実測値ではありません。",
  ],
  references: [
    { label: "Microsoft Learn: シャーディング パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/sharding" },
    { label: "Microsoft Learn: Azure Cosmos DB のパーティション分割と水平スケーリング", url: "https://learn.microsoft.com/ja-jp/azure/cosmos-db/partitioning-overview" },
    { label: "Microsoft Learn: Azure SQL Database のスケールアウト", url: "https://learn.microsoft.com/ja-jp/azure/azure-sql/database/elastic-scale-introduction" },
  ],
  english: {
    summary: "Split data horizontally and store each part in the shard chosen by a shard key, so that capacity and load that one store cannot handle are shared across several stores.",
    objectives: [
      "Send the same requests to a single data store and to several shards, and compare how many requests exceed capacity.",
      "See that a skewed shard key, such as a hot key or ever-growing IDs, overloads one shard.",
      "Switch between hash and range strategies and understand the trade-off between spreading load and range queries.",
    ],
    architecture: {
      description: "An app on Azure App Service picks the shard from the shard key in each request. In Azure Cosmos DB, data is divided into logical partitions by the partition key, and the service places them on physical partitions. In Azure SQL Database, you can use several databases as shards and map keys to databases with the shard map of the Elastic Database client library.",
      nodes: [
        { name: "Client", role: "Sends requests that carry a shard key, such as a tenant ID" },
        { ...azureServices.appService, role: "Chooses the shard from the shard key and routes the request", via: "HTTP request" },
        { ...azureServices.cosmosDb, role: "Splits data by the partition key and places it on physical partitions", via: "Partition key" },
        { ...azureServices.sqlDatabase, role: "Uses one database per shard and maps keys to them with a shard map", via: "Shard map decides the target" },
      ],
      response: "The app returns the result from the owning shard to the client. A query that spans shards has to be aggregated by the app.",
    },
    notes: [
      "The shard key is the most important decision. If values are skewed, traffic concentrates on certain keys, or an ever-increasing value is partitioned by range, one shard takes most of the load. Adding shards does not spread the load of a single key.",
      "Hash spreads load well, but a range query such as \"list the latest range\" now spans several shards. Range partitioning suits range queries but is more prone to skew.",
      "Joins, aggregations, and transactions across shards become hard. If you need them, keep a separate lookup table or precompute the results. Adding or moving shards requires moving data and managing consistency in the meantime.",
      "While one store fits your capacity and load, avoiding sharding is simpler. First check whether scaling up, a cache, or read replicas are enough.",
      <>Related patterns: <a href="#/patterns/index-table">Index Table</a> supports queries across shards; <a href="#/patterns/materialized-view">Materialized View</a> prepares aggregated results ahead of time.</>,
      "Counts, load, and capacity in the demo are relative, virtual values, not Azure service measurements.",
    ],
    references: [
      { label: "Microsoft Learn: Sharding pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/sharding" },
      { label: "Microsoft Learn: Partitioning and horizontal scaling in Azure Cosmos DB", url: "https://learn.microsoft.com/en-us/azure/cosmos-db/partitioning-overview" },
      { label: "Microsoft Learn: Scaling out Azure SQL Database", url: "https://learn.microsoft.com/en-us/azure/azure-sql/database/elastic-scale-introduction" },
    ],
  },
} satisfies Pattern;
