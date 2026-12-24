# Cloud Design Patterns Lab

[![サイト稼働状況](https://img.shields.io/website?url=https%3A%2F%2Fpatterns.labs.azurecloud.dev%2F&label=site&up_message=online&down_message=offline)](https://patterns.labs.azurecloud.dev/)

[English](README.md) · [公開サイトを開く](https://patterns.labs.azurecloud.dev/)

クラウドデザインパターンの挙動と、Azure での構成例を体験しながら学べる Web アプリです。すべてブラウザー内で実行され、Azure のアカウントやバックエンドは不要です。

リクエスト・負荷・障害・構成変更のシミュレーションを操作して、パターンを適用する場合としない場合の違いを比較できます。各パターンには解説、操作結果、Azure の構成例、設計上の注意点、公式資料を掲載しています。

共通画面と全45デモは日英両対応です。ライト・ダーク・端末設定に合わせたテーマを選べます。端末で「動きを減らす」が有効でも、デモのアニメーションは既定でオンです。各デモの下でオフにでき、選択はアプリに保存されます。

稼働状況バッジは公開サイトの HTTP 応答を確認します。デプロイの状態や稼働率を保証するものではありません。

## デザインパターン一覧

トップページでは、**全45パターン**をテーマ別に紹介しています。以下の本番サイトへのリンクから、各デモを開けます。

### レジリエンス（6）

レジリエンスのデモでは、リクエストがどこに届き、どこで待機し、拒否されるとどうなるかをアイソメトリック図で示します。

| パターン | 英語名 |
| --- | --- |
| [バルクヘッド](https://patterns.labs.azurecloud.dev/#/patterns/bulkhead) | Bulkhead |
| [サーキットブレーカー](https://patterns.labs.azurecloud.dev/#/patterns/circuit-breaker) | Circuit Breaker |
| [キューによる負荷平準化](https://patterns.labs.azurecloud.dev/#/patterns/queue-based-load-leveling) | Queue-Based Load Leveling |
| [レート制限](https://patterns.labs.azurecloud.dev/#/patterns/rate-limiting) | Rate Limiting |
| [再試行](https://patterns.labs.azurecloud.dev/#/patterns/retry) | Retry |
| [スロットリング](https://patterns.labs.azurecloud.dev/#/patterns/throttling) | Throttling |

### メッセージングと非同期処理（9）

| パターン | 英語名 |
| --- | --- |
| [非同期リクエスト・リプライ](https://patterns.labs.azurecloud.dev/#/patterns/asynchronous-request-reply) | Asynchronous Request-Reply |
| [コレオグラフィー](https://patterns.labs.azurecloud.dev/#/patterns/choreography) | Choreography |
| [クレームチェック](https://patterns.labs.azurecloud.dev/#/patterns/claim-check) | Claim Check |
| [競合コンシューマー](https://patterns.labs.azurecloud.dev/#/patterns/competing-consumers) | Competing Consumers |
| [メッセージングブリッジ](https://patterns.labs.azurecloud.dev/#/patterns/messaging-bridge) | Messaging Bridge |
| [パイプとフィルター](https://patterns.labs.azurecloud.dev/#/patterns/pipes-and-filters) | Pipes and Filters |
| [優先キュー](https://patterns.labs.azurecloud.dev/#/patterns/priority-queue) | Priority Queue |
| [発行・サブスクライブ](https://patterns.labs.azurecloud.dev/#/patterns/publisher-subscriber) | Publisher-Subscriber |
| [シーケンシャルコンボイ](https://patterns.labs.azurecloud.dev/#/patterns/sequential-convoy) | Sequential Convoy |

### データと整合性（9）

| パターン | 英語名 |
| --- | --- |
| [コマンドクエリ責務分離](https://patterns.labs.azurecloud.dev/#/patterns/cqrs) | CQRS |
| [キャッシュアサイド](https://patterns.labs.azurecloud.dev/#/patterns/cache-aside) | Cache-Aside |
| [補償トランザクション](https://patterns.labs.azurecloud.dev/#/patterns/compensating-transaction) | Compensating Transaction |
| [イベントソーシング](https://patterns.labs.azurecloud.dev/#/patterns/event-sourcing) | Event Sourcing |
| [インデックステーブル](https://patterns.labs.azurecloud.dev/#/patterns/index-table) | Index Table |
| [マテリアライズドビュー](https://patterns.labs.azurecloud.dev/#/patterns/materialized-view) | Materialized View |
| [Saga](https://patterns.labs.azurecloud.dev/#/patterns/saga) | Saga |
| [シャーディング](https://patterns.labs.azurecloud.dev/#/patterns/sharding) | Sharding |
| [トランザクショナルアウトボックス](https://patterns.labs.azurecloud.dev/#/patterns/transactional-outbox) | Transactional Outbox |

### ゲートウェイ・統合・移行（8）

| パターン | 英語名 |
| --- | --- |
| [アンバサダー](https://patterns.labs.azurecloud.dev/#/patterns/ambassador) | Ambassador |
| [腐敗防止レイヤー](https://patterns.labs.azurecloud.dev/#/patterns/anti-corruption-layer) | Anti-Corruption Layer |
| [フロントエンド向けバックエンド](https://patterns.labs.azurecloud.dev/#/patterns/backends-for-frontends) | Backends for Frontends |
| [ゲートウェイ集約](https://patterns.labs.azurecloud.dev/#/patterns/gateway-aggregation) | Gateway Aggregation |
| [ゲートウェイオフロード](https://patterns.labs.azurecloud.dev/#/patterns/gateway-offloading) | Gateway Offloading |
| [ゲートウェイルーティング](https://patterns.labs.azurecloud.dev/#/patterns/gateway-routing) | Gateway Routing |
| [サイドカー](https://patterns.labs.azurecloud.dev/#/patterns/sidecar) | Sidecar |
| [ストラングラーフィグ](https://patterns.labs.azurecloud.dev/#/patterns/strangler-fig) | Strangler Fig |

### 信頼性と配置（7）

| パターン | 英語名 |
| --- | --- |
| [コンピューティングリソース統合](https://patterns.labs.azurecloud.dev/#/patterns/compute-resource-consolidation) | Compute Resource Consolidation |
| [デプロイメントスタンプ](https://patterns.labs.azurecloud.dev/#/patterns/deployment-stamps) | Deployment Stamps |
| [ジオード](https://patterns.labs.azurecloud.dev/#/patterns/geode) | Geode |
| [ヘルスエンドポイント監視](https://patterns.labs.azurecloud.dev/#/patterns/health-endpoint-monitoring) | Health Endpoint Monitoring |
| [リーダー選出](https://patterns.labs.azurecloud.dev/#/patterns/leader-election) | Leader Election |
| [スケジューラー・エージェント・スーパーバイザー](https://patterns.labs.azurecloud.dev/#/patterns/scheduler-agent-supervisor) | Scheduler Agent Supervisor |
| [静的コンテンツホスティング](https://patterns.labs.azurecloud.dev/#/patterns/static-content-hosting) | Static Content Hosting |

### 構成とアクセス制御（6）

| パターン | 英語名 |
| --- | --- |
| [エッジワークロード構成](https://patterns.labs.azurecloud.dev/#/patterns/edge-workload-configuration) | Edge Workload Configuration |
| [外部構成ストア](https://patterns.labs.azurecloud.dev/#/patterns/external-configuration-store) | External Configuration Store |
| [フェデレーション ID](https://patterns.labs.azurecloud.dev/#/patterns/federated-identity) | Federated Identity |
| [ゲートキーパー](https://patterns.labs.azurecloud.dev/#/patterns/gatekeeper) | Gatekeeper |
| [検疫](https://patterns.labs.azurecloud.dev/#/patterns/quarantine) | Quarantine |
| [バレットキー](https://patterns.labs.azurecloud.dev/#/patterns/valet-key) | Valet Key |

## 開発ドキュメント

ビルド・検証・デプロイの手順は、[開発ガイド](DEVELOPMENT.ja.md)を参照してください。

## ライセンス

このアプリケーションは [GNU General Public License v3.0](LICENSE) のもとで公開しています。

第三者の素材にはそれぞれの利用条件が適用されます：[Microsoft Azure アイコン](https://learn.microsoft.com/ja-jp/azure/architecture/icons/#icon-terms)、[shadcn/ui コンポーネント](app/SHADCN-LICENSE.md)、[Simple Icons の GitHub マーク（CC0）](https://creativecommons.org/publicdomain/zero/1.0/)。
