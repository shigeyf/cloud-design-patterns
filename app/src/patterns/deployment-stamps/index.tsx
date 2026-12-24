import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";

export const deploymentStampsPattern = {
  id: "deployment-stamps",
  title: "デプロイメントスタンプ",
  englishTitle: "Deployment Stamps",
  category: "Reliability & Placement",
  wave: 5,
  model: "stepped",
  loadDemo: () => import("./Demo").then(module => module.DeploymentStampsDemo),
  summary: "データストアを含む構成一式を独立した複製（スタンプ）として複数用意し、各スタンプが決まった数のテナントを受け持つことで、拡張の上限を越え、障害や不具合の影響範囲（ブラストラディアス）を 1 スタンプに限ります。",
  objectives: [
    "同じテナントの増加を、1 つの環境で受ける構成と、スタンプに分ける構成で比べ、容量の余裕を確認する。",
    "デプロイ単位の停止、不良リリース、ノイジーネイバーで、影響を受けるテナント数がどう違うかを確認する。",
    "新規テナントを割り当てるディレクトリと、スタンプ単位の段階的な展開が果たす役割を理解する。",
  ],
  architecture: {
    description: "Azure Front Door が最も近い API Management のゲートウェイへ要求を届けます。API Management は Azure Cosmos DB に保存したテナントとスタンプの対応表を参照し、バックエンドの URL を該当スタンプの API へ動的に設定します。各スタンプは App Service と SQL Database などを備えた独立した複製で、決められた数のテナントを受け持ちます。",
    nodes: [
      { ...azureServices.frontDoor, role: "グローバルな入口。最も近い API Management のゲートウェイへ要求を振り向ける" },
      { ...azureServices.apiManagement, role: "対応表でテナントのスタンプを判断し、そのスタンプのバックエンドへ要求を転送するルーター", via: "要求の振り向け" },
      { ...azureServices.cosmosDb, role: "テナントとスタンプの対応表を保持し、グローバル分散で各リージョンへ複製する", via: "テナントのスタンプを照会" },
      { ...azureServices.appService, role: "スタンプ内のアプリケーション層。スタンプごとに独立してデプロイ・更新する", via: "対応するスタンプへ転送" },
      { ...azureServices.sqlDatabase, role: "スタンプ内のデータストア。ほかのスタンプとは共有せず、データも分離される", via: "スタンプ内のデータアクセス" },
    ],
    response: "スタンプ → 利用者：応答は、要求が通った経路を逆にたどって返ります。",
  },
  notes: [
    "スタンプを増やすと、環境の複製が増えるため、運用コストは大きく増えます。最初から 2 つ以上のスタンプを用意しておくと、「環境は 1 つ」という前提がコードや設定に紛れ込むのを防げます。",
    <>1 つの環境の拡張や増強で足りる、単純な構成には向きません。すべてのインスタンスにデータを複製したい場合は<a href="#/patterns/geode">ジオード</a>を、一部のコンポーネントだけを拡張したい場合は<a href="#/patterns/sharding">シャーディング</a>を検討します。静的コンテンツだけなら<a href="#/patterns/static-content-hosting">静的コンテンツのホスティング</a>で足ります。</>,
    "スタンプの容量には限りがあります。テナント数のような代理指標で上限を決め、各スタンプの使用量を監視して、満杯になる前に新しいスタンプを用意します。デモは、上限に達したら次のスタンプを開く単純な規則です。",
    "テナントとスタンプの対応表を引くルーターは、すべての要求の通り道です。複雑になりやすく、それ自体も高可用にする必要があります。複数のリージョンに置いて対応表を同期する構成を検討します。",
    "スタンプはそれぞれ独立しているため、スタンプ間でテナントを移すのは簡単ではありません。移す処理はアプリケーションが作り込む必要があります。スタンプ全体の集計や、スタンプをまたぐ監視も難しくなるので、Azure Monitor などで指標やログを集めます。",
    "スタンプを増やすほど、セキュリティポリシーや RBAC、ネットワーク制御などの構成が食い違いやすくなります。インフラをコードとして定義して展開を再現可能にし、構成のずれを継続的に検証します。",
    "スタンプは独立していますが、リージョンをまたぐ冗長性を自動的に備えるわけではありません。スタンプを置いたリージョンが使えなくなると、そのスタンプのテナントは復旧か別のスタンプへの移行まで利用できません。重要なテナントには、リージョンをまたぐ配置を検討します。",
    "デモの「不良リリースの保留」は、最初のスタンプで失敗を検知した時点で展開を止める、理想化した手順です。実際には、検証の基準と自動化の仕組みを用意する必要があります。",
    "デモのテナント数や上限は相対的な仮想値です。単一のデプロイが上限を超えると性能が落ちるという挙動も、教材上の仮定であり、Azure での実測値や性能の保証を示すものではありません。",
  ],
  references: [
    { label: "Microsoft Learn: Deployment Stamps pattern（英語）", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/deployment-stamp" },
    { label: "Microsoft Learn: マルチテナント ソリューションの更新に関する考慮事項（デプロイ リング）", url: "https://learn.microsoft.com/ja-jp/azure/architecture/guide/multitenant/considerations/updates" },
    { label: "Microsoft Learn: API Management の set-backend-service ポリシー", url: "https://learn.microsoft.com/ja-jp/azure/api-management/set-backend-service-policy" },
  ],
  english: {
    summary: "Deploy multiple independent copies of the full set of components, including data stores, as stamps. Each stamp serves a fixed number of tenants, which gets past scale limits and confines the blast radius of a failure or a bad change to one stamp.",
    objectives: [
      "Compare the same tenant growth in a single shared environment and in stamps, and see the capacity headroom.",
      "See how many tenants a deployment unit outage, a bad release and a noisy neighbor affect in each setup.",
      "Understand the roles of the directory that places new tenants and of rolling out stamp by stamp.",
    ],
    architecture: {
      description: "Azure Front Door sends a request to the closest API Management gateway. API Management looks up the tenant-to-stamp mapping stored in Azure Cosmos DB and sets the back-end URL dynamically to the matching stamp's API. Each stamp is an independent copy, with App Service and SQL Database among its components, and serves a fixed number of tenants.",
      nodes: [
        { ...azureServices.frontDoor, role: "Global entry point. Directs requests to the closest API Management gateway" },
        { ...azureServices.apiManagement, role: "Router that resolves a tenant's stamp from the mapping and forwards the request to that stamp's back end", via: "Request routing" },
        { ...azureServices.cosmosDb, role: "Stores the tenant-to-stamp mapping and replicates it to each region through global distribution", via: "Look up the tenant's stamp" },
        { ...azureServices.appService, role: "The application tier inside a stamp. Deployed and updated independently per stamp", via: "Forward to the matching stamp" },
        { ...azureServices.sqlDatabase, role: "The data store inside a stamp. Not shared with other stamps, so the data stays separated", via: "Data access within the stamp" },
      ],
      response: "Stamp to user: the response returns along the path the request took.",
    },
    notes: [
      "More stamps mean more copies of your environment, so the cost of running the solution rises substantially. Deploying at least two stamps from the start keeps the assumption of a single environment from creeping into code and configuration.",
      <>It is not suited to a simple workload that one environment can handle by scaling up or out. If you need data replicated to every instance, consider <a href="#/patterns/geode">Geode</a>; if only some components need to scale, consider <a href="#/patterns/sharding">Sharding</a>. For static content only, <a href="#/patterns/static-content-hosting">Static Content Hosting</a> is enough.</>,
      "A stamp has finite capacity. Define the limit with a proxy metric such as the number of tenants, monitor each stamp's usage, and bring up a new stamp before the current one is full. The demo uses a simple rule: open the next stamp when one reaches its limit.",
      "The router that looks up the tenant-to-stamp mapping sits on the path of every request. It can be complex to design and must itself be highly available. Consider placing it in several regions and syncing the mapping.",
      "Stamps are independent, so moving a tenant between stamps is hard, and the application must implement that move. Reporting across all stamps and observability across stamps also get harder, so collect metrics and logs with a service such as Azure Monitor.",
      "The more stamps you run, the easier it is for security policies, RBAC, network controls and other configuration to drift apart. Define the infrastructure as code so that deployments are repeatable, and validate continuously for drift.",
      "Stamps are independent, but they are not redundant across regions by themselves. If the region hosting a stamp becomes unavailable, its tenants lose access until it recovers or they move to another stamp. Consider cross-region placement for critical tenants.",
      "The demo's \"release held\" is an idealized procedure that stops the rollout as soon as the first stamp shows the failure. In practice you need validation criteria and automation to make that happen.",
      "The tenant counts and limits in the demo are relative, virtual values. That a single deployment slows down past its limit is an assumption made for teaching. None of this is an Azure measurement or a performance guarantee.",
    ],
    references: [
      { label: "Microsoft Learn: Deployment Stamps pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/deployment-stamp" },
      { label: "Microsoft Learn: Updates in a multitenant solution (deployment rings)", url: "https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/considerations/updates" },
      { label: "Microsoft Learn: API Management set-backend-service policy", url: "https://learn.microsoft.com/en-us/azure/api-management/set-backend-service-policy" },
    ],
  },
} satisfies Pattern;
