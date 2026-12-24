import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";

export const indexTablePattern = {
  id: "index-table",
  title: "インデックステーブル",
  englishTitle: "Index Table",
  category: "Data & Consistency",
  wave: 4,
  model: "stepped",
  loadDemo: () => import("./Demo").then(module => module.IndexTableDemo),
  summary: "主キーやパーティションキー以外の属性で頻繁に検索するとき、その属性から主キーを引ける索引用のテーブルを別に作り、全件走査を避けます。",
  objectives: [
    "同じ操作列で、全件を走査する場合と、索引テーブルで主キーを引いてから取得する場合の読み取りの処理件数を比較する。",
    "書き込みのたびに索引も更新するため、書き込みの処理が増えることを確認する。",
    "索引の反映が遅れる間、変更した項目が検索結果から漏れることと、ほとんどの項目に一致する値では効果がないことを確認する。",
  ],
  architecture: {
    description: "App Service 上のアプリが、パーティションキー以外の属性で検索するとき、Azure Cosmos DB の索引用コンテナーから主キーを引き、その主キーでデータ用コンテナーの項目を取得します。Azure Functions が変更フィードを読み、データが変わるたびに索引用コンテナーを更新します。",
    nodes: [
      { ...azureServices.appService, role: "属性で索引を検索し、主キーで項目を取得する。書き込みはデータ用コンテナーへ行う" },
      { ...azureServices.cosmosDb, role: "データ用コンテナー（主キーで配置）と、属性 → 主キーの索引用コンテナーを保持し、変更フィードで変更を通知する", via: "索引の検索・主キーでの取得・書き込み" },
      { ...azureServices.functions, role: "変更を受け取り、索引用コンテナーのエントリーを追加・更新・削除する", via: "変更フィード（Cosmos DB トリガー）" },
    ],
    response: "アプリは索引で見つけた主キーの項目を返します。索引の更新が遅れている間は、変更したばかりの項目が結果に含まれないことがあります。",
  },
  notes: [
    "索引テーブルは、書き込みのたびに更新するコピーです。保存の費用に加え、書き込みの処理量も増えます。実際に繰り返し使う検索だけに作り、使われなくなった索引は削除します。",
    "ソースと索引を同じトランザクションで更新できない場合は、結果整合性を前提にします。変更を確実に捕捉し（変更フィードなど）、更新処理は冪等にします。順序が入れ替わる更新に備え、バージョンを比べて新しい更新だけを適用します。",
    "索引が主キーだけを返す場合、アプリは続けて項目を取得する必要があります（二重の参照）。デモでは、索引エントリの読み取りと項目の取得を、どちらも処理件数に数えています。",
    "Azure Cosmos DB は既定でプロパティを自動的にインデックスしますが、パーティションキーを含まない検索は複数のパーティションにまたがります。グローバルセカンダリインデックスなど、データストア自体の機能で足りる場合は、そちらを優先します。文章検索やファセットが必要なら Azure AI Search も選択肢です。",
    "更新が速くて索引が追いつかない場合や、一部の値に大半のデータが偏る属性、取り得る値が少ない属性には向きません。",
    <>関連パターン：データを分割する <a href="#/patterns/sharding">シャーディング</a>、読み取り用の結果を作っておく <a href="#/patterns/materialized-view">マテリアライズドビュー</a>、変更を確実に伝える <a href="#/patterns/transactional-outbox">トランザクショナルアウトボックス</a>。</>,
    "デモの件数、処理量、ステップは相対的な仮想値で、Azure サービスの実測値ではありません。",
  ],
  references: [
    { label: "Microsoft Learn: インデックス テーブル パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/index-table" },
    { label: "Microsoft Learn: Azure Cosmos DB のグローバル セカンダリ インデックス", url: "https://learn.microsoft.com/ja-jp/azure/cosmos-db/global-secondary-indexes" },
    { label: "Microsoft Learn: Azure Cosmos DB の変更フィード", url: "https://learn.microsoft.com/ja-jp/azure/cosmos-db/change-feed" },
  ],
  english: {
    summary: "When you often query by an attribute other than the primary or partition key, keep a separate index table that maps that attribute to the primary key, so queries avoid a full scan.",
    objectives: [
      "Compare the items read when every query scans all items and when an index table returns primary keys that are then fetched, using the same operations.",
      "See that every write also updates the index, so writes cost more.",
      "Confirm that changed items go missing from results while the index lags, and that the index does not help for a value that most items match.",
    ],
    architecture: {
      description: "When an app on App Service queries by an attribute that is not the partition key, it looks up primary keys in an index container in Azure Cosmos DB, then fetches those items from the data container by key. Azure Functions reads the change feed and updates the index container whenever the data changes.",
      nodes: [
        { ...azureServices.appService, role: "Looks up the index by attribute and fetches items by primary key; writes go to the data container" },
        { ...azureServices.cosmosDb, role: "Holds the data container (placed by primary key) and the attribute → primary key index container, and exposes changes through the change feed", via: "Index lookup, fetch by key, writes" },
        { ...azureServices.functions, role: "Receives changes and adds, updates, or deletes entries in the index container", via: "Change feed (Cosmos DB trigger)" },
      ],
      response: "The app returns the items for the primary keys found in the index. While the index update is delayed, recently changed items can be missing from the result.",
    },
    notes: [
      "An index table is a copy that must be updated on every write. Beyond storage cost, it adds write work. Create one only for searches that run repeatedly, and remove indexes that are no longer used.",
      "If the source and the index cannot be updated in one transaction, design for eventual consistency. Capture each change durably (for example, with a change feed), make the update idempotent, and apply an update only if its version is newer, since updates can arrive out of order.",
      "A normalized index returns primary keys only, so the app must fetch the items afterward (a double lookup). The demo counts both reads in the processed items.",
      "Azure Cosmos DB indexes properties automatically by default, but a query without the partition key spans multiple partitions. If a feature of the data store itself, such as global secondary indexes, is enough, prefer it. Azure AI Search is another option for full-text search or facets.",
      "The pattern is a poor fit when updates outpace the index, when most of the data shares a few values of the attribute, or when the attribute has few possible values.",
      <>Related patterns: <a href="#/patterns/sharding">Sharding</a> splits the data, <a href="#/patterns/materialized-view">Materialized View</a> prepares query results, and <a href="#/patterns/transactional-outbox">Transactional Outbox</a> reliably publishes changes.</>,
      "Item counts, work, and steps in the demo are relative, virtual values, not Azure service measurements.",
    ],
    references: [
      { label: "Microsoft Learn: Index Table pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/index-table" },
      { label: "Microsoft Learn: Global secondary indexes in Azure Cosmos DB", url: "https://learn.microsoft.com/en-us/azure/cosmos-db/global-secondary-indexes" },
      { label: "Microsoft Learn: Change feed in Azure Cosmos DB", url: "https://learn.microsoft.com/en-us/azure/cosmos-db/change-feed" },
    ],
  },
} satisfies Pattern;
