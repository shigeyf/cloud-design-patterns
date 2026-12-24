import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";

export const gatekeeperPattern = {
  id: "gatekeeper",
  englishTitle: "Gatekeeper",
  title: "ゲートキーパー",
  category: "Configuration & Access",
  wave: 6,
  model: "stepped",
  loadDemo: () => import("./Demo").then(module => module.GatekeeperDemo),
  summary: "公開される入口と、業務処理やデータにアクセスするバックエンドを分け、入口で要求を認証・検証してから内部へ転送します。",
  objectives: [
    "バックエンドを直接公開する場合と、ゲートキーパーが先に検査する場合で、同じ要求列のうち不正な要求がどこまで届くかを比べる。",
    "入口を迂回した直接呼び出しと、ルールにない新しい手口の要求で、このパターンだけでは守れない範囲を確認する。",
  ],
  architecture: {
    description: "Azure Application Gateway の WAF が公開の入口で一般的な攻撃を検査します。Azure API Management が認証や要求の検証といったポリシーを適用し、通過した要求だけを、プライベート エンドポイントの背後にある Azure App Service のバックエンドへ転送します。",
    nodes: [
      { ...azureServices.applicationGateway, role: "公開の入口で WAF により一般的な攻撃を検査する" },
      { ...azureServices.apiManagement, role: "認証や要求の検証などのポリシーを適用し、通過した要求だけを内部へ転送する", via: "検査を通った要求の転送" },
      { ...azureServices.appService, role: "プライベート エンドポイントの背後で、ゲートキーパーからの要求だけを受けて業務処理を行う", via: "非公開ネットワーク経由の転送" },
    ],
    response: "不正な要求は入口で拒否され、検査を通った要求だけがバックエンドで処理されます。",
  },
  notes: [
    "バックエンドが公開のままだと、入口を迂回して直接呼ばれます。バックエンドは非公開ネットワークに置き、ゲートキーパーからだけ到達できるようにします。",
    "ゲートキーパーは認証・検証・遮断に専念させ、業務処理やデータへのアクセスは持たせません。侵害されても、その先の資産へ直接届かないようにするためです。",
    "ゲートキーパーはすべての要求が通る場所なので、単一障害点や性能のボトルネックになり得ます。冗長化し、監視します。",
    "入口の検査は既知の手口に基づくため、新しい手口は通過し得ます。ゲートキーパーだけに頼らず、バックエンドでも入力を検証します。",
    "アプリが単純で攻撃面が小さい場合や、追加の転送による遅延が許されない場合は、不要なこともあります。構成の複雑さと遅延の増加に見合うかを確認します。",
    <>入口で認証する外部の ID は<a href="#/patterns/federated-identity">フェデレーション ID</a>、クライアントへ限定的な権限だけを渡す方法は<a href="#/patterns/valet-key">バレット キー</a>も参照してください。</>,
    "デモの要求数は、2つの構成を比べるための仮想的な数値です。Azure サービスの実測値や保護の保証ではありません。",
  ],
  references: [
    { label: "Microsoft Learn: ゲートキーパー パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/gatekeeper" },
    { label: "Microsoft Learn: Application Gateway 上の Azure Web Application Firewall とは", url: "https://learn.microsoft.com/ja-jp/azure/web-application-firewall/ag/ag-overview" },
    { label: "Microsoft Learn: App Service のプライベート エンドポイント", url: "https://learn.microsoft.com/ja-jp/azure/app-service/networking/private-endpoint" },
  ],
  english: {
    summary: "Separate the public front door from the backend that runs business logic and accesses data, and authenticate and validate requests at the door before forwarding them inside.",
    objectives: [
      "Compare how far malicious requests get, for the same request sequence, when the backend is exposed directly and when a gatekeeper checks first.",
      "See what the pattern alone cannot protect against: calls that bypass the front door and requests using a new technique the rules do not know.",
    ],
    architecture: {
      description: "The WAF in Azure Application Gateway inspects the public front door for common attacks. Azure API Management applies policies such as authentication and request validation, and forwards only requests that pass to the backend on Azure App Service, which sits behind a private endpoint.",
      nodes: [
        { ...azureServices.applicationGateway, role: "Inspects the public front door for common attacks with the WAF" },
        { ...azureServices.apiManagement, role: "Applies policies such as authentication and request validation, and forwards only requests that pass", via: "Forwarding requests that passed the checks" },
        { ...azureServices.appService, role: "Sits behind a private endpoint, accepts requests only from the gatekeeper, and runs the business logic", via: "Forwarding over the private network" },
      ],
      response: "Malicious requests are rejected at the front door, and only requests that pass the checks are processed by the backend.",
    },
    notes: [
      "If the backend stays public, callers can bypass the front door and call it directly. Put the backend on a private network and make it reachable only from the gatekeeper.",
      "Keep the gatekeeper focused on authenticating, validating, and blocking, with no business logic or data access. Then a compromise of the gatekeeper does not give direct access to the assets behind it.",
      "Every request passes through the gatekeeper, so it can become a single point of failure or a performance bottleneck. Make it redundant and monitor it.",
      "Front-door checks rely on known techniques, so a new technique can get through. Do not rely on the gatekeeper alone; validate input in the backend too.",
      "It may be unnecessary when the app is simple with a small attack surface, or when the latency of an extra hop is not acceptable. Check that it is worth the added complexity and latency.",
      <>See also <a href="#/patterns/federated-identity">Federated Identity</a> for authenticating with an external identity provider at the door, and <a href="#/patterns/valet-key">Valet Key</a> for handing clients only limited access.</>,
      "Request counts in the demo are virtual numbers for comparing the two setups, not Azure measurements or a guarantee of protection.",
    ],
    references: [
      { label: "Microsoft Learn: Gatekeeper pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/gatekeeper" },
      { label: "Microsoft Learn: What is Azure Web Application Firewall on Azure Application Gateway?", url: "https://learn.microsoft.com/en-us/azure/web-application-firewall/ag/ag-overview" },
      { label: "Microsoft Learn: Using private endpoints for Azure App Service", url: "https://learn.microsoft.com/en-us/azure/app-service/overview-private-endpoint" },
    ],
  },
} satisfies Pattern;
