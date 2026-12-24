import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";

export const cqrsPattern = {
  id: "cqrs",
  title: "コマンドクエリ責務分離",
  englishTitle: "CQRS",
  category: "Data & Consistency",
  wave: 4,
  model: "stepped",
  loadDemo: () => import("./Demo").then(module => module.CqrsDemo),
  summary: "更新（コマンド）と参照（クエリ）のモデルを分け、それぞれの負荷と形に合わせて設計できるようにします。",
  objectives: [
    "同じ要求列で、1つのモデルがコマンドとクエリを両方処理する場合と、書き込み側と読み取り側を分けた場合の待ちを比較する。",
    "書き込みが急増しても、分離した読み取り側はクエリに応答し続けることを確認する。",
    "分離の代償として、読み取りモデルが書き込み側より遅れ、古い版を返す期間があることを確認する。",
  ],
  architecture: {
    description: "Azure App Service 上のアプリがコマンドとクエリを別の経路で処理します。コマンドは Azure SQL Database（書き込みモデル）に確定し、射影処理が変更を Azure Cosmos DB（読み取りモデル）へ非同期に反映します。",
    nodes: [
      { name: "クライアント", role: "更新と参照を要求する" },
      { ...azureServices.appService, role: "コマンドを検証して書き込み側へ、クエリを読み取り側へ振り分ける", via: "HTTP 要求" },
      { ...azureServices.sqlDatabase, role: "書き込みモデル。トランザクションで更新を確定する正本", via: "コマンド（書き込み）" },
      { ...azureServices.cosmosDb, role: "読み取りモデル。画面や API の形に合わせた非正規化データを保持する", via: "非同期の射影（クエリはここから）" },
    ],
    response: "クエリは読み取りモデルから応答します。射影が追いつくまでは、書き込み側より古い値を返すことがあります。射影処理の実装方法（バックグラウンドのワーカー、関数など）はこの図では特定していません。",
  },
  notes: [
    "読み取りモデルは結果整合です。更新直後の画面で自分の変更が見えないことがあるため、許容できる遅延を決め、必要なら更新した本人にだけ書き込み結果を直接返すなどの設計を加えます。",
    "ストアが2つになるため、運用、コスト、障害点も増えます。射影処理は失敗や重複配信に備えて冪等にし、読み取りモデルを正本から作り直せるようにしておきます。",
    "単純な CRUD や、参照と更新で同じ形のデータを使い、常に最新値が必要な業務では、分けるメリットより複雑さが上回ります。まず1つのモデルで十分か検討してください。",
    <>関連パターン：変更履歴を正本にする<a href="#/patterns/event-sourcing">イベントソーシング</a>、検索向けの結果をあらかじめ作る<a href="#/patterns/materialized-view">マテリアライズドビュー</a>、更新とイベント発行を一貫させる<a href="#/patterns/transactional-outbox">トランザクショナルアウトボックス</a>。</>,
    "デモの件数やステップは相対的な仮想値で、Azure サービスの実測値ではありません。",
  ],
  references: [
    { label: "Microsoft Learn: CQRS パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/cqrs" },
    { label: "Microsoft Learn: Azure Cosmos DB のデータをモデル化する", url: "https://learn.microsoft.com/ja-jp/azure/cosmos-db/nosql/modeling-data" },
    { label: "Microsoft Learn: Azure SQL Database サービスとは", url: "https://learn.microsoft.com/ja-jp/azure/azure-sql/database/sql-database-paas-overview" },
  ],
  english: {
    summary: "Separate the models for updates (commands) and reads (queries) so each can be designed for its own load and shape.",
    objectives: [
      "Compare the waiting when one model handles both commands and queries with the waiting when the write and read sides are separated, using the same requests.",
      "Confirm that during a write burst, the separated read side keeps answering queries.",
      "See the cost of the split: the read model lags the write side and sometimes returns an older version.",
    ],
    architecture: {
      description: "An app on Azure App Service handles commands and queries on separate paths. Commands are committed to Azure SQL Database (the write model), and a projection process applies the changes to Azure Cosmos DB (the read model) asynchronously.",
      nodes: [
        { name: "Client", role: "Requests updates and reads" },
        { ...azureServices.appService, role: "Validates commands and routes them to the write side, and routes queries to the read side", via: "HTTP request" },
        { ...azureServices.sqlDatabase, role: "Write model: the source of truth that commits updates transactionally", via: "Command (write)" },
        { ...azureServices.cosmosDb, role: "Read model: holds denormalized data shaped for screens and APIs", via: "Asynchronous projection (queries read from here)" },
      ],
      response: "Queries are answered from the read model. Until the projection catches up, it can return values older than the write side. This diagram does not prescribe how the projection runs (for example, a background worker or a function).",
    },
    notes: [
      "The read model is eventually consistent. A screen shown right after an update may not include the change, so decide how much delay is acceptable and, if needed, return the write result directly to the user who made it.",
      "Two stores mean more to operate, pay for, and monitor. Make the projection idempotent to survive failures and duplicate delivery, and keep the ability to rebuild the read model from the source of truth.",
      "For simple CRUD, or when reads and writes use the same shape of data and must always be current, the split adds more complexity than it removes. Check whether one model is enough first.",
      <>Related patterns: <a href="#/patterns/event-sourcing">Event Sourcing</a> keeps the change history as the source of truth; <a href="#/patterns/materialized-view">Materialized View</a> prepares query results ahead of time; <a href="#/patterns/transactional-outbox">Transactional Outbox</a> keeps the update and the event publication consistent.</>,
      "Counts and steps in the demo are relative, virtual values, not Azure service measurements.",
    ],
    references: [
      { label: "Microsoft Learn: CQRS pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/cqrs" },
      { label: "Microsoft Learn: Data modeling in Azure Cosmos DB", url: "https://learn.microsoft.com/en-us/azure/cosmos-db/nosql/modeling-data" },
      { label: "Microsoft Learn: What is the Azure SQL Database service?", url: "https://learn.microsoft.com/en-us/azure/azure-sql/database/sql-database-paas-overview" },
    ],
  },
} satisfies Pattern;
