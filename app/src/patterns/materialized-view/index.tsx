import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";

export const materializedViewPattern = {
  id: "materialized-view",
  title: "マテリアライズドビュー",
  englishTitle: "Materialized View",
  category: "Data & Consistency",
  wave: 4,
  model: "stepped",
  loadDemo: () => import("./Demo").then(module => module.MaterializedViewDemo),
  summary: "照会のたびに複数のデータを結合・集計せず、読み取り用の結果をあらかじめ作っておき、照会ではその結果を読みます。",
  objectives: [
    "同じ操作列で、照会時に結合・集計する場合と、用意済みのビューを読む場合の処理行数を比較する。",
    "ソースの更新からリフレッシュまでの間、ビューが古い値を返すことを確認する。",
    "更新が多く照会が少ない場合は、リフレッシュの処理がビューの利点を上回ることを確認する。",
  ],
  architecture: {
    description: "書き込み用のデータは Azure Cosmos DB に保存します。Azure Functions が変更フィードを読み、注文を集計して、読み取り用の Azure SQL Database にビューを書き込みます。ダッシュボードはソースではなくビューを照会します。",
    nodes: [
      { ...azureServices.cosmosDb, role: "注文などの正本を保持し、変更フィードで変更を通知する" },
      { ...azureServices.functions, role: "変更を受け取り、ビューを再計算して更新する", via: "変更フィード（Cosmos DB トリガー）" },
      { ...azureServices.sqlDatabase, role: "集計済みの行を保持し、読み取り専用で提供する", via: "集計結果の書き込み（upsert）" },
      { name: "ダッシュボード", role: "集計済みの売上レポートを照会する", via: "SELECT（集計済みの行）" },
    ],
    response: "ダッシュボードはビューから集計結果を受け取ります。ビューはソースの変更を反映するまで古い場合があります。",
  },
  notes: [
    "ビューは正本ではなく、ソースから再構築できる読み取り用のデータです。照会側はビューを直接更新しません。再構築の手順と、再構築中に前回の完成版を返し続けるかどうかを決めておきます。",
    "リフレッシュ間隔が許容できる古さの上限を決めます。イベントごとに更新すると新しくなりますが、ソースが頻繁に変わるとリフレッシュの処理が増えます。変更の通知が失われると古いまま気づかないため、ビューの更新時刻を監視します。",
    "デモはリフレッシュのたびにソース全行を再集計する単純なモデルです。実際には、差分だけを更新する方法や、更新中の読み取りの扱いも設計します。",
    "ソースが単純で直接照会しやすい場合、更新が非常に多い場合、常に最新の値が必要な場合には向きません。リフレッシュの処理と保存の費用が増える割に、効果が小さくなります。",
    <>関連パターン：読み取りモデルを分ける <a href="#/patterns/cqrs">CQRS</a>、イベントから状態を再構築する <a href="#/patterns/event-sourcing">イベントソーシング</a>、頻繁に読む値を一時的に保持する <a href="#/patterns/cache-aside">キャッシュアサイド</a>。</>,
    "デモの行数、処理量、ステップは相対的な仮想値で、Azure サービスの実測値ではありません。",
  ],
  references: [
    { label: "Microsoft Learn: マテリアライズド ビュー パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/materialized-view" },
    { label: "Microsoft Learn: Azure Cosmos DB の変更フィード", url: "https://learn.microsoft.com/ja-jp/azure/cosmos-db/change-feed" },
    { label: "Microsoft Learn: Azure Functions の Azure Cosmos DB トリガー", url: "https://learn.microsoft.com/ja-jp/azure/azure-functions/functions-bindings-cosmosdb-v2-trigger" },
  ],
  english: {
    summary: "Instead of joining and aggregating several data sets on every query, prepare a read-optimized result ahead of time and have queries read it.",
    objectives: [
      "Compare the rows processed when each query joins and aggregates and when it reads a prepared view, using the same operations.",
      "See that the view returns old values between a source update and the next refresh.",
      "Confirm that with many writes and few queries, refresh work can outweigh the benefit of the view.",
    ],
    architecture: {
      description: "Write-side data is stored in Azure Cosmos DB. Azure Functions reads the change feed, aggregates the orders, and writes the view to Azure SQL Database for reads. The dashboard queries the view, not the source.",
      nodes: [
        { ...azureServices.cosmosDb, role: "Holds the source of truth, such as orders, and exposes changes through the change feed" },
        { ...azureServices.functions, role: "Receives changes, recomputes the view, and updates it", via: "Change feed (Cosmos DB trigger)" },
        { ...azureServices.sqlDatabase, role: "Holds the prepared rows and serves them for reads", via: "Write aggregated results (upsert)" },
        { name: "Dashboard", role: "Queries the prepared sales report", via: "SELECT (prepared rows)" },
      ],
      response: "The dashboard receives the aggregated result from the view. The view can be out of date until it reflects the source changes.",
    },
    notes: [
      "The view is not the source of truth; it is read-optimized data that can be rebuilt from the source. Queries never update it directly. Decide how to rebuild it, and whether to keep serving the last complete version during a rebuild.",
      "The refresh interval sets the upper bound of acceptable staleness. Refreshing on every event keeps the view newer but adds refresh work when the source changes often. If a change notification is lost, the view stays stale unnoticed, so monitor how old the view is.",
      "The demo uses a simple model that re-aggregates every source row on each refresh. A real design also considers incremental updates and how reads behave during a refresh.",
      "The pattern is a poor fit when the source is simple to query directly, changes very frequently, or must always be current. The refresh work and storage cost then outweigh the benefit.",
      <>Related patterns: <a href="#/patterns/cqrs">CQRS</a> separates the read model, <a href="#/patterns/event-sourcing">Event Sourcing</a> rebuilds state from events, and <a href="#/patterns/cache-aside">Cache-Aside</a> temporarily holds frequently read values.</>,
      "Row counts, work, and steps in the demo are relative, virtual values, not Azure service measurements.",
    ],
    references: [
      { label: "Microsoft Learn: Materialized View pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/materialized-view" },
      { label: "Microsoft Learn: Change feed in Azure Cosmos DB", url: "https://learn.microsoft.com/en-us/azure/cosmos-db/change-feed" },
      { label: "Microsoft Learn: Azure Cosmos DB trigger for Azure Functions", url: "https://learn.microsoft.com/en-us/azure/azure-functions/functions-bindings-cosmosdb-v2-trigger" },
    ],
  },
} satisfies Pattern;
