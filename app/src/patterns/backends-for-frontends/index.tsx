import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";
import { BackendsForFrontendsDemo } from "./Demo";

export const backendsForFrontendsPattern = {
  id: "backends-for-frontends",
  title: "フロントエンド向けバックエンド",
  englishTitle: "Backends for Frontends",
  category: "API & Integration",
  wave: 3,
  model: "stepped",
  Demo: BackendsForFrontendsDemo,
  summary: "Web やモバイルなどクライアントの種類ごとに専用のバックエンドを用意し、それぞれに合わせた API として独立して進化させます。",
  objectives: [
    "1つの汎用バックエンドがクライアントごとの違いを妥協で吸収する場合と、クライアント別の BFF がそれぞれに最適化する場合を比較する。",
    "必要なデータ量が違うクライアントで、受信するデータの量と使われないデータを比較する。",
    "Web 向けの変更が、共通のバックエンドでは他のクライアントにも及び、BFF では及ばないことを確認する。",
  ],
  architecture: {
    description: "Web とモバイルのクライアントが、Azure API Management を入口として、それぞれ専用の BFF を呼び出します。BFF は共有する業務サービスを呼び出し、クライアントに必要な形へ整形・集約します。",
    nodes: [
      { name: "Web・モバイルのクライアント", role: "種類ごとに必要なデータ量や画面が異なる" },
      { ...azureServices.apiManagement, role: "共通の入口。認証や監視などの共通処理を担い、クライアントごとの BFF へルーティングする", via: "HTTPS 要求" },
      { ...azureServices.functions, role: "Web 向け BFF とモバイル向け BFF を別々に実装し、レスポンスをクライアントごとに整形・集約する", via: "クライアント別のルーティング" },
      { ...azureServices.containerApps, role: "共有する業務サービス（例：カタログ・レビュー・在庫）を実行し、業務ロジックを1か所に保つ", via: "下流サービスの呼び出し" },
    ],
    response: "各 BFF が下流サービスの結果をクライアントに合わせて整形し、API Management 経由で返します。",
  },
  notes: [
    "メリットは、クライアントごとに API の形やリリース時期を決められることです。1つのクライアントのための変更が、他のクライアントの要件や既存の動作と衝突しにくくなります。",
    "トレードオフとして、動かすサービスが増え、運用の手間が増えます。BFF の分だけ経路が増え、呼び出しに1段の遅延が加わる点も考慮します。",
    "BFF 間でコードが重複しがちです。BFF にはクライアント固有の処理だけを置き、業務ロジックは共有する下流サービスに集約します。認証・監視などの共通処理は BFF の外に出します。",
    "次のような場合は向きません。クライアントが同じような要求をする場合や、クライアントが1種類だけの場合は、BFF を分ける利点が小さく、1つの API で足ります。GraphQL を使うなど、他の手段で足りる場合もあります。",
    <>共通処理をゲートウェイへ寄せる方法は<a href="#/patterns/gateway-offloading">ゲートウェイオフロード</a>、1回の呼び出しで複数サービスの結果をまとめる方法は<a href="#/patterns/gateway-aggregation">ゲートウェイ集約</a>、要求の振り分けは<a href="#/patterns/gateway-routing">ゲートウェイルーティング</a>を参照してください。</>,
    "デモのデータ量（単位）、待ち時間（仮想秒）、件数は、仮想的な相対値です。Azure サービスの実測値や性能を示すものではありません。",
  ],
  references: [
    { label: "Microsoft Learn: フロントエンド向けバックエンド パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/backends-for-frontends" },
    { label: "Microsoft Learn: API Management の主要な概念", url: "https://learn.microsoft.com/ja-jp/azure/api-management/api-management-key-concepts" },
    { label: "Microsoft Learn: Azure Functions の概要", url: "https://learn.microsoft.com/ja-jp/azure/azure-functions/functions-overview" },
  ],
  english: {
    summary: "Provide a dedicated backend for each type of client, such as web and mobile, so each gets an API tailored to it and can evolve independently.",
    objectives: [
      "Compare one general-purpose backend that absorbs client differences through compromise with a BFF per client that optimizes for each.",
      "Compare how much data clients with different needs receive, and how much of it goes unused.",
      "See that a web-only change reaches other clients through a shared backend but not through BFFs.",
    ],
    architecture: {
      description: "Web and mobile clients enter through Azure API Management and each call their own BFF. The BFFs call shared business services and shape or aggregate the results for their client.",
      nodes: [
        { name: "Web and mobile clients", role: "Each client type has different data and screen needs" },
        { ...azureServices.apiManagement, role: "Common entry point. Handles shared concerns such as authentication and monitoring, and routes to the BFF for each client", via: "HTTPS request" },
        { ...azureServices.functions, role: "Implements the web BFF and the mobile BFF separately, shaping and aggregating responses per client", via: "Per-client routing" },
        { ...azureServices.containerApps, role: "Runs the shared business services (for example catalog, reviews, and inventory) so business logic stays in one place", via: "Downstream service calls" },
      ],
      response: "Each BFF shapes the downstream results for its client and returns them through API Management.",
    },
    notes: [
      "The benefit is that each client can have its own API shape and release schedule. A change for one client is less likely to conflict with another client’s requirements or existing behavior.",
      "As a trade-off, there are more services to run and operate. Each BFF also adds a hop, so consider the added latency.",
      "Code tends to be duplicated across BFFs. Keep only client-specific logic in a BFF, and keep business logic in shared downstream services. Move shared concerns such as authentication and monitoring out of the BFFs.",
      "Do not use it when clients make similar requests or when there is only one kind of client. The benefit is small and one API is enough. Other approaches, such as GraphQL, may also be enough.",
      <>For moving shared concerns into a gateway, see <a href="#/patterns/gateway-offloading">Gateway Offloading</a>. For combining results from several services in one call, see <a href="#/patterns/gateway-aggregation">Gateway Aggregation</a>, and for dispatching requests, see <a href="#/patterns/gateway-routing">Gateway Routing</a>.</>,
      "The data amounts (units), waiting times (virtual seconds), and counts in the demo are virtual, relative values. They are not Azure measurements or performance figures.",
    ],
    references: [
      { label: "Microsoft Learn: Backends for Frontends pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/backends-for-frontends" },
      { label: "Microsoft Learn: API Management key concepts", url: "https://learn.microsoft.com/en-us/azure/api-management/api-management-key-concepts" },
      { label: "Microsoft Learn: Azure Functions overview", url: "https://learn.microsoft.com/en-us/azure/azure-functions/functions-overview" },
    ],
  },
} satisfies Pattern;
