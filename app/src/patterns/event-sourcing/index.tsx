import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";

export const eventSourcingPattern = {
  id: "event-sourcing",
  title: "イベントソーシング",
  englishTitle: "Event Sourcing",
  category: "Data & Consistency",
  wave: 4,
  model: "stepped",
  loadDemo: () => import("./Demo").then(module => module.EventSourcingDemo),
  summary: "現在の状態を上書きせず、状態を変えた出来事（イベント）を追記して保存し、状態はイベントを再生して求めます。",
  objectives: [
    "同じ操作列で、現在値を上書きする方式とイベントを追記する方式を比べ、過去の状態に答えられるかどうかの違いを確認する。",
    "誤った操作を編集ではなく打ち消しのイベントで訂正し、監査に必要な履歴を残せることを確認する。",
    "状態の復元にはイベントの再生が必要で、スナップショットがその量を減らすことを確認する。",
  ],
  architecture: {
    description: "Azure Functions がコマンドを検証し、結果のイベントを Azure Cosmos DB のイベントストアへ追記します。Cosmos DB の変更フィードを関数が読み取り、Azure Event Hubs 経由で射影や他のシステムなどの購読側へイベントを届けます。",
    nodes: [
      { name: "クライアント", role: "コマンドを送る" },
      { ...azureServices.functions, role: "コマンドを検証し、現在の状態を再生で求めて、新しいイベントを作る", via: "HTTP コマンド" },
      { ...azureServices.cosmosDb, role: "イベントストア。集約 ID をパーティションキーにしてイベントを追記し、スナップショットも保存する", via: "イベントの追記" },
      { ...azureServices.eventHubs, role: "追記されたイベントを購読側（射影の更新、他システム）へ配信する", via: "変更フィードを読む関数が転送" },
    ],
    response: "現在の状態や過去の時点の状態は、イベントストアからスナップショット以降のイベントを再生して求めます。購読側は Event Hubs 経由で受け取るため、射影は結果整合です。Event Hubs はイベントを保持する期間が限られるため、正本のイベントストアとしては使いません。",
  },
  notes: [
    "状態の読み出しには再生が必要です。イベントが増えるほど遅くなるため、一定数ごとにスナップショットを保存し、そこからの差分だけを再生します。スナップショットはいつでも捨てて作り直せる、あくまで最適化です。",
    "保存したイベントは書き換えません。誤りは打ち消しのイベントを追記して訂正します。イベントの形は将来も読めるようにバージョン管理が必要で、個人情報の削除要求への対応も設計に含めます。",
    "履歴や監査が不要な単純な CRUD、更新が少なく現在値だけ分かればよい業務には向きません。学習コストと実装の複雑さが、得られる利点を上回りやすくなります。",
    "参照のたびに再生するのは現実的ではないため、通常は読み取り用の射影を別に持ちます。射影は遅れるので、読み取りの古さを許容できるか確認してください。",
    <>関連パターン：読み取りモデルを分ける<a href="#/patterns/cqrs">CQRS</a>、イベントから作る検索向けの結果<a href="#/patterns/materialized-view">マテリアライズドビュー</a>、取り消しを追加の操作で表す<a href="#/patterns/compensating-transaction">補償トランザクション</a>、長い業務を段階で進める<a href="#/patterns/saga">サガ</a>。</>,
    "デモの件数やステップは相対的な仮想値で、Azure サービスの実測値ではありません。",
  ],
  references: [
    { label: "Microsoft Learn: イベント ソーシング パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/event-sourcing" },
    { label: "Microsoft Learn: 変更フィードを操作する（Azure Cosmos DB）", url: "https://learn.microsoft.com/ja-jp/azure/cosmos-db/change-feed" },
    { label: "Microsoft Learn: Azure Event Hubs とは - リアルタイム データ ストリーミング プラットフォーム", url: "https://learn.microsoft.com/ja-jp/azure/event-hubs/event-hubs-about" },
  ],
  english: {
    summary: "Instead of overwriting the current state, store the events that changed it by appending them, and compute the state by replaying them.",
    objectives: [
      "Run the same operations against overwriting the current value and against appending events, and see whether each can answer questions about a past state.",
      "Correct a mistake with a compensating event rather than an edit, and see that the history needed for audit stays intact.",
      "See that rebuilding state requires replaying events, and that a snapshot reduces how many are replayed.",
    ],
    architecture: {
      description: "Azure Functions validates commands and appends the resulting events to an event store in Azure Cosmos DB. A function reads the Cosmos DB change feed and delivers the events through Azure Event Hubs to subscribers such as projections and other systems.",
      nodes: [
        { name: "Client", role: "Sends commands" },
        { ...azureServices.functions, role: "Validates the command, rebuilds the current state by replay, and creates the new event", via: "HTTP command" },
        { ...azureServices.cosmosDb, role: "Event store: appends events using the aggregate ID as the partition key, and also stores snapshots", via: "Append events" },
        { ...azureServices.eventHubs, role: "Delivers appended events to subscribers (projection updates, other systems)", via: "Forwarded by a function reading the change feed" },
      ],
      response: "The current state, or the state at a past point, is computed by replaying the events after the latest snapshot from the event store. Subscribers receive events through Event Hubs, so projections are eventually consistent. Event Hubs retains events for a limited period, so it is not used as the source-of-truth event store.",
    },
    notes: [
      "Reading state requires replay. The more events there are, the slower it gets, so save a snapshot every so many events and replay only the difference. A snapshot is just an optimization that you can discard and rebuild at any time.",
      "Stored events are never rewritten. Fix a mistake by appending a compensating event. Event shapes need versioning so they stay readable in the future, and the design must also cover requests to delete personal data.",
      "It is a poor fit for simple CRUD without a need for history or audit, or for workloads with few updates where only the current value matters. The learning cost and complexity tend to outweigh the benefit.",
      "Replaying on every read is impractical, so you normally keep separate read projections. Projections lag, so confirm that stale reads are acceptable.",
      <>Related patterns: <a href="#/patterns/cqrs">CQRS</a> separates the read model; <a href="#/patterns/materialized-view">Materialized View</a> prepares query results built from events; <a href="#/patterns/compensating-transaction">Compensating Transaction</a> expresses an undo as an additional operation; <a href="#/patterns/saga">Saga</a> advances a long business process in steps.</>,
      "Counts and steps in the demo are relative, virtual values, not Azure service measurements.",
    ],
    references: [
      { label: "Microsoft Learn: Event Sourcing pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/event-sourcing" },
      { label: "Microsoft Learn: Work with the change feed (Azure Cosmos DB)", url: "https://learn.microsoft.com/en-us/azure/cosmos-db/change-feed" },
      { label: "Microsoft Learn: What is Azure Event Hubs - Real-time data streaming platform", url: "https://learn.microsoft.com/en-us/azure/event-hubs/event-hubs-about" },
    ],
  },
} satisfies Pattern;
