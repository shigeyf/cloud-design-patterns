import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";

export const gatewayRoutingPattern = {
  id: "gateway-routing",
  title: "ゲートウェイルーティング",
  englishTitle: "Gateway Routing",
  category: "API & Integration",
  wave: 3,
  model: "stepped",
  loadDemo: () => import("./Demo").then(module => module.GatewayRoutingDemo),
  summary: "クライアントには 1 つの入口だけを見せ、要求のパスなどに応じてゲートウェイがバックエンドへ転送します。",
  objectives: [
    "サービスの分割、バックエンドの移転、バージョンの切り替えを、クライアントが転送先を持つ構成と、ゲートウェイが持つ構成で比較する。",
    "同じ運用の変更でも、ゲートウェイありではルーティング表の書き換えだけで済み、配布済みのクライアントを変更しなくてよいことを確かめる。",
  ],
  architecture: {
    description: "クライアントは入口の URL だけを知っています。Azure Application Gateway が URL パスのルールで転送先のバックエンドプールを選びます。バックエンドが変わっても、書き換えるのはゲートウェイのルールです。",
    nodes: [
      { name: "クライアント", role: "入口の 1 つの URL だけを知り、バックエンドの配置を知らない" },
      { ...azureServices.applicationGateway, role: "URL パスベースのルーティング規則で、要求を転送先に振り分ける", via: "入口 URL への HTTP 要求" },
      { ...azureServices.appService, role: "バックエンドプールの転送先として、各サービスの API を実行する", via: "ルールで選んだ転送先へ転送" },
    ],
    response: "選ばれたバックエンドの応答が、ゲートウェイ経由でクライアントに返ります。",
  },
  notes: [
    "利点：クライアントが知る宛先は 1 つになり、サービスの分割・移転・版の切り替えをクライアントへ影響させずに行えます。切り戻しも、ゲートウェイ側の設定変更で済みます。",
    "トレードオフ：ゲートウェイは単一障害点や性能のボトルネックになり得ます。可用性とスケールを設計し、ルール変更の管理とテストも必要です。",
    "ルールは上から順に評価されます。Application Gateway の URL パスベースのルーティングでも、具体的なパスのルールを、ワイルドカードのルールより前に置く必要があります。",
    "適さない場合：バックエンドが 1 つか 2 つだけで、分割や移転の見込みも小さいなら、ゲートウェイを置く利点は小さくなります。",
    "落とし穴：バックエンドへ直接アクセスできると、ゲートウェイを迂回されます。バックエンドの公開範囲は制限します。また、このデモの「版の切り替え」は全クライアントを一度に切り替えます。段階的な公開をするなら、重みやヘッダーで振り分けられる機能を、使うゲートウェイ製品で確認してください。",
    <>1 つの要求を複数のバックエンドへ並列に呼び出して合成するなら<a href="#/patterns/gateway-aggregation">ゲートウェイ集約</a>、認証や TLS 終端のような共通機能をゲートウェイへ移すなら<a href="#/patterns/gateway-offloading">ゲートウェイオフロード</a>を検討します。クライアントの種類ごとに入口を分けるなら<a href="#/patterns/backends-for-frontends">フロントエンド向けバックエンド</a>、既存システムを段階的に置き換えるなら<a href="#/patterns/strangler-fig">ストラングラーフィグ</a>も参照してください。</>,
    "デモの要求、運用の変更、数値は、考え方を比べるための仮想的なものです。Azure での実測値ではありません。グローバルな入口が必要なら、Azure Front Door のように地域をまたぐサービスも選択肢です。",
  ],
  references: [
    { label: "Microsoft Learn: ゲートウェイ ルーティング パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/gateway-routing" },
    { label: "Microsoft Learn: Application Gateway の URL パスベースのルーティングの概要", url: "https://learn.microsoft.com/ja-jp/azure/application-gateway/url-route-overview" },
    { label: "Microsoft Learn: Application Gateway で App Service をバックエンドにする", url: "https://learn.microsoft.com/ja-jp/azure/application-gateway/configure-web-app" },
  ],
  english: {
    summary: "Show clients a single entry point and let a gateway route each request to a backend by path or other rules.",
    objectives: [
      "Compare service splits, backend moves and version switches when the client holds the routes with when the gateway holds them.",
      "Confirm that the same operational change needs only a routing-table edit with the gateway, with no change to clients already in the field.",
    ],
    architecture: {
      description: "The client knows only the entry URL. Azure Application Gateway picks a backend pool by URL path rules. When a backend changes, you edit the gateway rule.",
      nodes: [
        { name: "Client", role: "Knows one entry URL and nothing about how the backends are laid out" },
        { ...azureServices.applicationGateway, role: "Sends each request to its target using URL path-based routing rules", via: "HTTP request to the entry URL" },
        { ...azureServices.appService, role: "Runs each service's API as a backend pool target", via: "Forwarded to the target the rule selects" },
      ],
      response: "The selected backend's response returns to the client through the gateway.",
    },
    notes: [
      "Benefit: the client knows one address, and you can split services, move them or switch versions without affecting clients. Rolling back is also a configuration change at the gateway.",
      "Trade-off: the gateway can become a single point of failure or a performance bottleneck. Plan for its availability and scale, and manage and test rule changes.",
      "Rules are evaluated in order. Even with Application Gateway URL path-based routing, put specific path rules before wildcard rules.",
      "When not to use it: with only one or two backends and little prospect of splitting or moving them, the gateway adds little.",
      "Pitfall: if clients can reach backends directly, they bypass the gateway, so restrict the backends' public access. Also, this demo's version switch moves all clients at once. For a gradual rollout, check that the gateway product you use can route by weight or header.",
      <>To call several backends in parallel and compose one response, consider <a href="#/patterns/gateway-aggregation">Gateway Aggregation</a>. To move shared concerns such as authentication or TLS termination into the gateway, see <a href="#/patterns/gateway-offloading">Gateway Offloading</a>. For per-client-type entry points see <a href="#/patterns/backends-for-frontends">Backends for Frontends</a>, and for gradually replacing a legacy system see <a href="#/patterns/strangler-fig">Strangler Fig</a>.</>,
      "The requests, operational changes and numbers in the demo are virtual and exist to compare ideas. They are not Azure measurements. If you need a global entry point, a service that spans regions, such as Azure Front Door, is also an option.",
    ],
    references: [
      { label: "Microsoft Learn: Gateway Routing pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-routing" },
      { label: "Microsoft Learn: URL path-based routing overview for Application Gateway", url: "https://learn.microsoft.com/en-us/azure/application-gateway/url-route-overview" },
      { label: "Microsoft Learn: Configure App Service with Application Gateway", url: "https://learn.microsoft.com/en-us/azure/application-gateway/configure-web-app" },
    ],
  },
} satisfies Pattern;
