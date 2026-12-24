import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";

export const gatewayOffloadingPattern = {
  id: "gateway-offloading",
  title: "ゲートウェイオフロード",
  englishTitle: "Gateway Offloading",
  category: "API & Integration",
  wave: 3,
  model: "stepped",
  loadDemo: () => import("./Demo").then(module => module.GatewayOffloadingDemo),
  summary: "TLS・認証・レート制限などの共通処理を、各サービスではなくゲートウェイで1回だけ実装します。",
  objectives: [
    "共通処理を各サービスで実装する場合と、ゲートウェイへ任せる場合で、認証の抜け漏れが起きる箇所を比較する。",
    "証明書の更新など共通ルールの変更で、手を入れる場所が N か所か 1 か所かを比較する。",
    "不正な要求やレート制限を超えた要求が、サービスに届く前に入口で止まることを確認する。",
  ],
  architecture: {
    description: "クライアントは、ゲートウェイである Azure API Management にだけ接続します。ゲートウェイが共通処理を済ませた要求だけを、Azure App Service 上のサービスへ転送します。",
    nodes: [
      { name: "クライアント", role: "ゲートウェイの公開エンドポイントへ要求を送る" },
      { ...azureServices.apiManagement, role: "TLS 終端、validate-jwt による JWT 検証、rate-limit-by-key による制限などの共通処理を担う", via: "HTTPS 要求" },
      { ...azureServices.appService, role: "業務処理だけを実行する。アクセス制限で、ゲートウェイ経由の通信だけを受け付ける", via: "共通処理を通過した要求" },
    ],
    response: "サービスの応答はゲートウェイ経由でクライアントへ返ります。拒否された要求は、ゲートウェイがサービスへ転送せずに応答します。",
  },
  notes: [
    "メリットは、共通処理の実装と更新を1か所にまとめられることです。サービス側は業務処理に集中でき、不正な要求がサービスの処理能力を消費する前に拒否できます。",
    "トレードオフとして、ゲートウェイが単一障害点やボトルネックになり得ます。可用性と処理能力の設計が必要で、経路が1段増える分、遅延も加わります。また、攻撃者に狙われやすい重要な構成要素になります。",
    "ゲートウェイを迂回できると、共通処理が効きません。サービスは、ネットワークの分離やアクセス制限で、ゲートウェイからの通信だけを受け付けるようにします。",
    "ゲートウェイからサービスまでの通信も、必要に応じて TLS で保護します。その場合、サービス側の証明書の発行・更新は引き続き必要です。呼び出し元の識別情報をサービスへ引き継ぐ設計も必要です。",
    "次のような場合は向きません。特定のサービスだけに必要な処理、業務ロジックに近い処理、ゲートウェイを経由する遅延を許容できない処理は、ゲートウェイへ移さずサービス側に置きます。ゲートウェイの設定変更を、複数チームが1つの窓口へ依頼する状態になる場合も注意が必要です。",
    <>要求の振り分けは<a href="#/patterns/gateway-routing">ゲートウェイルーティング</a>、複数サービスへの呼び出しの集約は<a href="#/patterns/gateway-aggregation">ゲートウェイ集約</a>と組み合わせられます。クライアントの種類ごとにゲートウェイ側の API を分ける場合は<a href="#/patterns/backends-for-frontends">フロントエンド向けバックエンド</a>も参照してください。</>,
    "デモの件数や変更箇所は、仮想的な相対値です。Azure サービスの実測値や性能を示すものではありません。",
  ],
  references: [
    { label: "Microsoft Learn: ゲートウェイ オフロード パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/gateway-offloading" },
    { label: "Microsoft Learn: API Management の validate-jwt ポリシー", url: "https://learn.microsoft.com/ja-jp/azure/api-management/validate-jwt-policy" },
    { label: "Microsoft Learn: App Service のアクセス制限", url: "https://learn.microsoft.com/ja-jp/azure/app-service/overview-access-restrictions" },
  ],
  english: {
    summary: "Implement shared concerns such as TLS, authentication, and rate limiting once at a gateway instead of in every service.",
    objectives: [
      "Compare where authentication gaps can occur when each service implements shared concerns versus when a gateway handles them.",
      "Compare how many places must change for a shared rule, such as a certificate renewal: N services or one gateway.",
      "See invalid and over-limit requests stopped at the edge before they reach the services.",
    ],
    architecture: {
      description: "Clients connect only to the gateway, Azure API Management. Only requests that have passed the shared checks are forwarded to services running on Azure App Service.",
      nodes: [
        { name: "Client", role: "Sends requests to the gateway’s public endpoint" },
        { ...azureServices.apiManagement, role: "Handles shared concerns: TLS termination, JWT validation with validate-jwt, and limits with rate-limit-by-key", via: "HTTPS request" },
        { ...azureServices.appService, role: "Runs business logic only; access restrictions accept traffic from the gateway only", via: "Request that passed the shared checks" },
      ],
      response: "Service responses return to the client through the gateway. For rejected requests, the gateway responds itself without forwarding them.",
    },
    notes: [
      "The benefit is that shared concerns are implemented and updated in one place. Services can focus on business logic, and invalid requests are rejected before they consume service capacity.",
      "As a trade-off, the gateway can become a single point of failure or a bottleneck, so plan its availability and capacity. It also adds a hop of latency and is a high-value target for attackers.",
      "If the gateway can be bypassed, its checks do not apply. Use network isolation or access restrictions so services accept traffic only from the gateway.",
      "Where needed, also protect the gateway-to-service hop with TLS. The services then still need certificates that are issued and rotated. You also need a way to pass the caller’s identity on to the service.",
      "Do not use it for concerns that only one service needs, that are close to business logic, or that cannot tolerate the extra hop. Keep those in the service. Also watch for a situation where many teams must queue gateway changes through a single owner.",
      <>Combine it with <a href="#/patterns/gateway-routing">Gateway Routing</a> to dispatch requests and <a href="#/patterns/gateway-aggregation">Gateway Aggregation</a> to combine calls to several services. If you shape the gateway-facing API per client type, see also <a href="#/patterns/backends-for-frontends">Backends for Frontends</a>.</>,
      "The counts and changes in the demo are virtual, relative values. They are not Azure measurements or performance figures.",
    ],
    references: [
      { label: "Microsoft Learn: Gateway Offloading pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-offloading" },
      { label: "Microsoft Learn: API Management validate-jwt policy", url: "https://learn.microsoft.com/en-us/azure/api-management/validate-jwt-policy" },
      { label: "Microsoft Learn: App Service access restrictions", url: "https://learn.microsoft.com/en-us/azure/app-service/overview-access-restrictions" },
    ],
  },
} satisfies Pattern;
