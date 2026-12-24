import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";

export const gatewayAggregationPattern = {
  id: "gateway-aggregation",
  title: "ゲートウェイ集約",
  englishTitle: "Gateway Aggregation",
  category: "API & Integration",
  wave: 3,
  model: "stepped",
  loadDemo: () => import("./Demo").then(module => module.GatewayAggregationDemo),
  summary: "クライアントの 1 回の要求をゲートウェイが受け、複数のバックエンドを並列に呼び出して、1 つの応答にまとめて返します。",
  objectives: [
    "低速な回線で何度も往復するクライアントと、1 回の要求をゲートウェイが集約する構成を、同じ条件で比べる。",
    "遅いバックエンドや失敗したバックエンドがあるとき、ゲートウェイの待ち時間が最も遅い呼び出しで決まることと、部分応答か全体エラーかの方針の違いを確かめる。",
  ],
  architecture: {
    description: "クライアントは 1 回だけ要求します。Azure API Management がポリシーで複数のバックエンド API へ並列に要求し、結果を 1 つの応答に合成します。バックエンドはクライアントから見えません。",
    nodes: [
      { name: "クライアント", role: "画面に必要なデータを、1 回の要求でゲートウェイに求める" },
      { ...azureServices.apiManagement, role: "wait ポリシーの中の send-request で複数のバックエンドを並列に呼び、タイムアウトと失敗時の扱いを決めて応答を合成する", via: "低速な回線で 1 回の HTTP 要求" },
      { ...azureServices.containerApps, role: "注文・配送・顧客プロフィールなどの API を実行する。クライアントからは直接見えない", via: "並列の HTTP 要求" },
    ],
    response: "ゲートウェイが各バックエンドの応答を 1 つにまとめて、クライアントへ 1 回で返します。",
  },
  notes: [
    "利点：低速な回線を通る要求と接続が減り、データの取得方法がクライアントから隠れます。失敗時の方針も、ゲートウェイの 1 か所に集められます。",
    "トレードオフ：ゲートウェイは単一障害点や性能のボトルネックになり得ます。また、全体の待ち時間は、最も遅い呼び出し（タイムアウトを含む）で決まります。部分的なデータで足りるかどうか、足りない場合は全体を失敗にするかを、業務の要件として決めます。",
    "落とし穴：クライアントが同じバックエンドを並列に呼べるなら、時間の短縮は小さくなります。デモの「並列に呼ぶ」では、ゲートウェイありのほうが遅い条件もあります。集約の複雑な処理をゲートウェイに詰め込むのも避け、重いなら、ゲートウェイの背後に専用の集約サービスを置きます。",
    "適さない場合：1 つのサービスへの呼び出しを減らしたいだけなら、そのサービスにバッチ操作を用意します。クライアントがバックエンドの近くにあり、通信が低遅延なら、効果は小さくなります。",
    "実装の注意：非同期 I/O、相関 ID、呼び出しごとのタイムアウト、再試行とサーキットブレーカーの併用、キャッシュによるフェイルオーバーを検討します。API Management の send-request ポリシーには timeout と ignore-error の属性があります。",
    <>障害の波及を抑えるには<a href="#/patterns/bulkhead">バルクヘッド</a>、<a href="#/patterns/circuit-breaker">サーキットブレーカー</a>、<a href="#/patterns/retry">再試行</a>を組み合わせます。要求を振り分けるだけなら<a href="#/patterns/gateway-routing">ゲートウェイルーティング</a>、クライアントの種類ごとに集約を分けるなら<a href="#/patterns/backends-for-frontends">フロントエンド向けバックエンド</a>、共通機能を移すなら<a href="#/patterns/gateway-offloading">ゲートウェイオフロード</a>を参照してください。</>,
    "デモの時間、回線、サービスの処理時間は仮想的な相対値です。Azure での実測値ではありません。",
  ],
  references: [
    { label: "Microsoft Learn: ゲートウェイ集約パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/gateway-aggregation" },
    { label: "Microsoft Learn: API Management の wait ポリシー", url: "https://learn.microsoft.com/ja-jp/azure/api-management/wait-policy" },
    { label: "Microsoft Learn: API Management の send-request ポリシー", url: "https://learn.microsoft.com/ja-jp/azure/api-management/send-request-policy" },
  ],
  english: {
    summary: "The gateway receives one client request, calls several backends in parallel and returns one composed response.",
    objectives: [
      "Compare a client making repeated round trips over a slow link with a gateway aggregating one request, under the same conditions.",
      "See that the gateway's wait is set by its slowest call when a backend is slow or failing, and compare a partial response with a whole-response error.",
    ],
    architecture: {
      description: "The client makes one request. Azure API Management calls several backend APIs in parallel through policies and composes one response. The backends are not visible to the client.",
      nodes: [
        { name: "Client", role: "Asks the gateway for everything a screen needs in one request" },
        { ...azureServices.apiManagement, role: "Calls backends in parallel with send-request inside a wait policy, decides timeouts and failure handling, and composes the response", via: "One HTTP request over the slow link" },
        { ...azureServices.containerApps, role: "Runs the orders, shipping and customer profile APIs, which the client cannot reach directly", via: "Parallel HTTP requests" },
      ],
      response: "The gateway combines the backends' responses and returns them to the client at once.",
    },
    notes: [
      "Benefit: fewer requests and connections over the slow link, and how the data is fetched stays hidden from the client. You can also define failure handling in one place, the gateway.",
      "Trade-off: the gateway can become a single point of failure or a performance bottleneck. The overall wait is set by the slowest call, including its timeout. Decide from the business requirements whether partial data is enough or whether a missing part should fail the whole response.",
      "Pitfall: if the client can call the same backends in parallel, the time saved shrinks. In the demo's “In parallel” option, the gateway side is slower in some conditions. Avoid packing complex aggregation logic into the gateway; if it is heavy, place a dedicated aggregation service behind the gateway.",
      "When not to use it: if you only want fewer calls to a single service, give that service a batch operation instead. If the client is close to the backends on a low-latency network, the benefit is small.",
      "Implementation: consider async I/O, correlation IDs, per-call timeouts, retries together with circuit breakers, and cache-based failover. The API Management send-request policy has timeout and ignore-error attributes.",
      <>To contain failures, combine <a href="#/patterns/bulkhead">Bulkhead</a>, <a href="#/patterns/circuit-breaker">Circuit Breaker</a> and <a href="#/patterns/retry">Retry</a>. If you only need to dispatch requests, see <a href="#/patterns/gateway-routing">Gateway Routing</a>. To separate aggregation per client type, see <a href="#/patterns/backends-for-frontends">Backends for Frontends</a>, and to move shared concerns, see <a href="#/patterns/gateway-offloading">Gateway Offloading</a>.</>,
      "The times, links and service processing times in the demo are virtual relative values, not Azure measurements.",
    ],
    references: [
      { label: "Microsoft Learn: Gateway Aggregation pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-aggregation" },
      { label: "Microsoft Learn: API Management wait policy", url: "https://learn.microsoft.com/en-us/azure/api-management/wait-policy" },
      { label: "Microsoft Learn: API Management send-request policy", url: "https://learn.microsoft.com/en-us/azure/api-management/send-request-policy" },
    ],
  },
} satisfies Pattern;
