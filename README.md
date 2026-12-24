# Cloud Design Patterns Lab

[![Site status](https://img.shields.io/website?url=https%3A%2F%2Fpatterns.labs.azurecloud.dev%2F&label=site&up_message=online&down_message=offline)](https://patterns.labs.azurecloud.dev/)

[日本語](README.ja.md) · [Open the application](https://patterns.labs.azurecloud.dev/)

Cloud Design Patterns Lab is an interactive learning application for exploring cloud design patterns and example Azure architectures. Everything runs in your browser without an Azure account or backend.

Compare behavior with and without a pattern using simulations of requests, load, failures, and configuration changes. Each pattern includes an explanation, interactive results, an Azure architecture example, design considerations, and official references.

The catalog and all 45 demos support Japanese and English. Light, dark, and system themes are available. Demo animations are on by default, even if your device is set to reduce motion. You can turn them off below any demo, and the app remembers your choice.

The status badge checks the public site's HTTP availability; it is not a deployment status or an uptime guarantee.

## Design patterns

All **45 patterns** are available from the home page, grouped by theme. Open each demo on the production site using the links below.

### Resilience (6)

The resilience demos use isometric scenes to show where requests go, where they wait, and what happens when they're rejected.

| Pattern | Japanese name |
| --- | --- |
| [Bulkhead](https://patterns.labs.azurecloud.dev/#/patterns/bulkhead) | バルクヘッド |
| [Circuit Breaker](https://patterns.labs.azurecloud.dev/#/patterns/circuit-breaker) | サーキットブレーカー |
| [Queue-Based Load Leveling](https://patterns.labs.azurecloud.dev/#/patterns/queue-based-load-leveling) | キューによる負荷平準化 |
| [Rate Limiting](https://patterns.labs.azurecloud.dev/#/patterns/rate-limiting) | レート制限 |
| [Retry](https://patterns.labs.azurecloud.dev/#/patterns/retry) | 再試行 |
| [Throttling](https://patterns.labs.azurecloud.dev/#/patterns/throttling) | スロットリング |

### Messaging & asynchronous processing (9)

| Pattern | Japanese name |
| --- | --- |
| [Asynchronous Request-Reply](https://patterns.labs.azurecloud.dev/#/patterns/asynchronous-request-reply) | 非同期リクエスト・リプライ |
| [Choreography](https://patterns.labs.azurecloud.dev/#/patterns/choreography) | コレオグラフィー |
| [Claim Check](https://patterns.labs.azurecloud.dev/#/patterns/claim-check) | クレームチェック |
| [Competing Consumers](https://patterns.labs.azurecloud.dev/#/patterns/competing-consumers) | 競合コンシューマー |
| [Messaging Bridge](https://patterns.labs.azurecloud.dev/#/patterns/messaging-bridge) | メッセージングブリッジ |
| [Pipes and Filters](https://patterns.labs.azurecloud.dev/#/patterns/pipes-and-filters) | パイプとフィルター |
| [Priority Queue](https://patterns.labs.azurecloud.dev/#/patterns/priority-queue) | 優先キュー |
| [Publisher-Subscriber](https://patterns.labs.azurecloud.dev/#/patterns/publisher-subscriber) | 発行・サブスクライブ |
| [Sequential Convoy](https://patterns.labs.azurecloud.dev/#/patterns/sequential-convoy) | シーケンシャルコンボイ |

### Data & consistency (9)

| Pattern | Japanese name |
| --- | --- |
| [CQRS](https://patterns.labs.azurecloud.dev/#/patterns/cqrs) | コマンドクエリ責務分離 |
| [Cache-Aside](https://patterns.labs.azurecloud.dev/#/patterns/cache-aside) | キャッシュアサイド |
| [Compensating Transaction](https://patterns.labs.azurecloud.dev/#/patterns/compensating-transaction) | 補償トランザクション |
| [Event Sourcing](https://patterns.labs.azurecloud.dev/#/patterns/event-sourcing) | イベントソーシング |
| [Index Table](https://patterns.labs.azurecloud.dev/#/patterns/index-table) | インデックステーブル |
| [Materialized View](https://patterns.labs.azurecloud.dev/#/patterns/materialized-view) | マテリアライズドビュー |
| [Saga](https://patterns.labs.azurecloud.dev/#/patterns/saga) | Saga |
| [Sharding](https://patterns.labs.azurecloud.dev/#/patterns/sharding) | シャーディング |
| [Transactional Outbox](https://patterns.labs.azurecloud.dev/#/patterns/transactional-outbox) | トランザクショナルアウトボックス |

### Gateway, integration & migration (8)

| Pattern | Japanese name |
| --- | --- |
| [Ambassador](https://patterns.labs.azurecloud.dev/#/patterns/ambassador) | アンバサダー |
| [Anti-Corruption Layer](https://patterns.labs.azurecloud.dev/#/patterns/anti-corruption-layer) | 腐敗防止レイヤー |
| [Backends for Frontends](https://patterns.labs.azurecloud.dev/#/patterns/backends-for-frontends) | フロントエンド向けバックエンド |
| [Gateway Aggregation](https://patterns.labs.azurecloud.dev/#/patterns/gateway-aggregation) | ゲートウェイ集約 |
| [Gateway Offloading](https://patterns.labs.azurecloud.dev/#/patterns/gateway-offloading) | ゲートウェイオフロード |
| [Gateway Routing](https://patterns.labs.azurecloud.dev/#/patterns/gateway-routing) | ゲートウェイルーティング |
| [Sidecar](https://patterns.labs.azurecloud.dev/#/patterns/sidecar) | サイドカー |
| [Strangler Fig](https://patterns.labs.azurecloud.dev/#/patterns/strangler-fig) | ストラングラーフィグ |

### Reliability & placement (7)

| Pattern | Japanese name |
| --- | --- |
| [Compute Resource Consolidation](https://patterns.labs.azurecloud.dev/#/patterns/compute-resource-consolidation) | コンピューティングリソース統合 |
| [Deployment Stamps](https://patterns.labs.azurecloud.dev/#/patterns/deployment-stamps) | デプロイメントスタンプ |
| [Geode](https://patterns.labs.azurecloud.dev/#/patterns/geode) | ジオード |
| [Health Endpoint Monitoring](https://patterns.labs.azurecloud.dev/#/patterns/health-endpoint-monitoring) | ヘルスエンドポイント監視 |
| [Leader Election](https://patterns.labs.azurecloud.dev/#/patterns/leader-election) | リーダー選出 |
| [Scheduler Agent Supervisor](https://patterns.labs.azurecloud.dev/#/patterns/scheduler-agent-supervisor) | スケジューラー・エージェント・スーパーバイザー |
| [Static Content Hosting](https://patterns.labs.azurecloud.dev/#/patterns/static-content-hosting) | 静的コンテンツホスティング |

### Configuration & access control (6)

| Pattern | Japanese name |
| --- | --- |
| [Edge Workload Configuration](https://patterns.labs.azurecloud.dev/#/patterns/edge-workload-configuration) | エッジワークロード構成 |
| [External Configuration Store](https://patterns.labs.azurecloud.dev/#/patterns/external-configuration-store) | 外部構成ストア |
| [Federated Identity](https://patterns.labs.azurecloud.dev/#/patterns/federated-identity) | フェデレーション ID |
| [Gatekeeper](https://patterns.labs.azurecloud.dev/#/patterns/gatekeeper) | ゲートキーパー |
| [Quarantine](https://patterns.labs.azurecloud.dev/#/patterns/quarantine) | 検疫 |
| [Valet Key](https://patterns.labs.azurecloud.dev/#/patterns/valet-key) | バレットキー |

## Development documentation

See the [development guide](DEVELOPMENT.md) for build, validation, and deployment instructions.

## License

This application is licensed under the [GNU General Public License v3.0](LICENSE).

Third-party assets retain their own terms: [Microsoft Azure icons](https://learn.microsoft.com/en-us/azure/architecture/icons/#icon-terms), [shadcn/ui components](app/SHADCN-LICENSE.md), and the [Simple Icons GitHub mark (CC0)](https://creativecommons.org/publicdomain/zero/1.0/).
