import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";

export const cacheAsidePattern = {
  id: "cache-aside",
  title: "キャッシュアサイド",
  englishTitle: "Cache-Aside",
  category: "Data & Consistency",
  wave: 1,
  model: "stepped",
  loadDemo: () => import("./Demo").then(module => module.CacheAsideDemo),
  summary: "読み取り時にまずキャッシュを確認し、無いときだけデータベースから読んでキャッシュへ保存します。",
  objectives: [
    "同じ操作列で、毎回データベースを読む場合と、キャッシュを先に見る場合のデータベース読み取り回数を比較する。",
    "更新時にキャッシュのキーを削除する場合と削除しない場合で、古い値が返る期間の違いを確認する。",
    "キャッシュが空になっても、データベースから応答を続けられることを確認する。",
  ],
  architecture: {
    description: "Azure App Service 上のアプリが、読み取りのたびに Azure Managed Redis を先に確認します。キャッシュに無い場合はアプリが Azure SQL Database から読み、結果を Redis に保存します。",
    nodes: [
      { name: "クライアント", role: "データの参照や更新を要求する" },
      { ...azureServices.appService, role: "キャッシュの確認、ミス時のデータベース読み取り、更新時のキー削除を実行する", via: "HTTP 要求" },
      { ...azureServices.managedRedis, role: "頻繁に読まれる値を有効期限付きで保持する", via: "GET / SET / DEL" },
      { ...azureServices.sqlDatabase, role: "正本のデータを保持し、ミスと更新を処理する", via: "ミス時の読み取り・更新" },
    ],
    response: "アプリがキャッシュまたはデータベースの値をクライアントに返します。キャッシュ自体はデータベースを読みに行きません。",
  },
  notes: [
    "キャッシュは正本ではありません。更新時にキーを削除しても、削除前に読んだ値を別の処理がキャッシュへ保存する競合が起こり得ます。許容できる古さに合わせて有効期限（TTL）を決めます。",
    "デモは1つのキーを更新後に削除する単純な流れです。実システムでは、削除に失敗した場合の再試行や、キャッシュの追い出し、事前の読み込み（プライミング）も検討します。",
    "読み取りがまれなデータや、常に最新の値が必要なデータでは効果が小さく、複雑さだけが増えます。その場合はキャッシュを使わない設計も検討します。",
    <>関連パターン：検索用の結果をあらかじめ作る<a href="#/patterns/materialized-view">マテリアライズドビュー</a>、読み取りモデルを分ける <a href="#/patterns/cqrs">CQRS</a>。</>,
    "デモの回数やステップは相対的な仮想値で、Azure サービスの実測値ではありません。",
  ],
  references: [
    { label: "Microsoft Learn: キャッシュ アサイド パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/cache-aside" },
    { label: "Microsoft Learn: キャッシュのガイダンス", url: "https://learn.microsoft.com/ja-jp/azure/architecture/best-practices/caching" },
    { label: "Microsoft Learn: Azure Managed Redis の概要", url: "https://learn.microsoft.com/ja-jp/azure/redis/overview" },
  ],
  english: {
    summary: "Check the cache first on a read; only on a miss, read the database and store the result in the cache.",
    objectives: [
      "Compare database reads when every request reads the database and when the cache is checked first, using the same operations.",
      "See how long stale values can be returned when an update deletes the cached key and when it does not.",
      "Confirm that the app can keep answering from the database when the cache becomes empty.",
    ],
    architecture: {
      description: "An app on Azure App Service checks Azure Managed Redis on each read. On a miss, the app reads from Azure SQL Database and stores the result in Redis.",
      nodes: [
        { name: "Client", role: "Requests reads and updates" },
        { ...azureServices.appService, role: "Checks the cache, reads the database on a miss, and deletes the key on update", via: "HTTP request" },
        { ...azureServices.managedRedis, role: "Holds frequently read values with an expiration time", via: "GET / SET / DEL" },
        { ...azureServices.sqlDatabase, role: "Holds the source of truth and handles misses and updates", via: "Read on miss / update" },
      ],
      response: "The app returns the cached or database value to the client. The cache never reads the database on its own.",
    },
    notes: [
      "The cache is not the source of truth. Even if an update deletes the key, another request can store a value it read before the update, creating a race. Choose the time to live (TTL) to match how much staleness you can accept.",
      "The demo updates one key and then deletes it. A real system also needs to handle a failed delete with retries, cache eviction, and optionally priming the cache.",
      "Data that is rarely read, or that must always be current, gains little and still adds complexity. Consider not caching it.",
      <>Related patterns: <a href="#/patterns/materialized-view">Materialized View</a> prepares query results ahead of time; <a href="#/patterns/cqrs">CQRS</a> separates the read model.</>,
      "Counts and steps in the demo are relative, virtual values, not Azure service measurements.",
    ],
    references: [
      { label: "Microsoft Learn: Cache-Aside pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/cache-aside" },
      { label: "Microsoft Learn: Caching guidance", url: "https://learn.microsoft.com/en-us/azure/architecture/best-practices/caching" },
      { label: "Microsoft Learn: Azure Managed Redis overview", url: "https://learn.microsoft.com/en-us/azure/redis/overview" },
    ],
  },
} satisfies Pattern;
