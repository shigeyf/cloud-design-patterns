import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";
import { StaticContentHostingDemo } from "./Demo";

export const staticContentHostingPattern = {
  id: "static-content-hosting",
  title: "静的コンテンツホスティング",
  englishTitle: "Static Content Hosting",
  category: "Reliability & Placement",
  wave: 5,
  model: "stepped",
  Demo: StaticContentHostingDemo,
  summary: "画像・スクリプト・CSS などの静的コンテンツを、アプリサーバーではなくストレージとエッジのキャッシュから配信します。アプリは動的なリクエストに集中でき、静的なリクエストによる負荷と待ち時間を減らせます。",
  objectives: [
    "アプリサーバーが静的・動的の両方を処理する構成と、静的コンテンツを Blob Storage と Front Door から配信する構成を、同じトラフィックで比べる。",
    "キャッシュのミスとヒット、TTL の期限切れによる取り直しが、原本とアプリの負荷にどう影響するかを確認する。",
    "同じ URL で更新したときに古い版が返る期間と、パージ・バージョン付き URL による回避を確認する。",
  ],
  architecture: {
    description: "静的コンテンツは Azure Blob Storage の静的 Web サイト（$web コンテナー）に置き、その前段に Azure Front Door などのキャッシュ付き配信サービスを置きます。エッジのキャッシュにあれば、そのまま応答します。キャッシュにない場合だけ、原本の Blob Storage から取得します。動的なリクエストは、App Service などのアプリへ別のルートで届けます。",
    nodes: [
      { ...azureServices.frontDoor, role: "エッジでコンテンツをキャッシュし、静的なルートと動的なルートを振り分ける" },
      { ...azureServices.storageAccounts, role: "静的 Web サイトとして、静的ファイルを匿名の読み取り専用で提供する原本になる", via: "キャッシュミス時" },
      { ...azureServices.appService, role: "動的なリクエストだけを処理し、静的ファイルの配信負荷を負わない", via: "動的ルート" },
    ],
    response: "Blob Storage → Front Door → 利用者：取得した静的コンテンツをキャッシュに保存して応答します。",
  },
  notes: [
    "静的コンテンツを分けると、アプリの CPU と帯域を動的な処理に使え、スケールの対象も小さくなります。ただし、コスト面の利点は、避けられる計算資源・トラフィック量・キャッシュヒット率で決まります。静的コンテンツがごく少量なら、分ける手間のほうが大きくなることがあります。",
    "キャッシュは原本の変更を知りません。原本を変更・削除・制限しても、キャッシュ済みのコピーは無効になりません。変更した資産は新しいバージョン付き URL で公開し、それを参照するページを後からデプロイします。",
    "キャッシュのパージは反映までに時間がかかり、ブラウザーのキャッシュは消せません。パージは、バージョン付き URL にできない場合の補助と考えます。",
    "TTL を長くするとヒット率とエッジからの応答が増えますが、更新の反映は遅くなります。短くすると新しさが増す代わりに、ミスと原本へのアクセスが増えます。",
    "Blob Storage の静的 Web サイトは、匿名の読み取り専用です。認証・認可はサポートされないため、必要な場合は Azure Static Web Apps を検討します。ヘッダー（Cache-Control や CORS に関わるものなど）の設定は、Azure CDN 経由でのみ行えます。非公開のコンテンツには、バレットキー（SAS などのトークン）を使い、共有キャッシュに載せない設計にします。",
    "ユーザーごとに内容が変わるコンテンツは、リクエストごとに生成が必要なので、このパターンに向きません。キャッシュできるのは GET のリクエストだけです。",
    <>非公開のリソースへ限定的にアクセスさせるには、<a href="#/patterns/valet-key">バレットキー</a>パターンを組み合わせます。</>,
    "デモは、1 つのキャッシュで、仮想的な待ち時間と処理能力を使っています。実際のエッジ拠点は、それぞれ独自のキャッシュを持ちます。数値は相対的な仮想値で、Azure の実際の性能や料金を示すものではなく、効果を保証するものでもありません。",
  ],
  references: [
    { label: "Microsoft Learn: 静的コンテンツ ホスティング パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/static-content-hosting" },
    { label: "Microsoft Learn: Azure Blob Storage での静的 Web サイト ホスティング", url: "https://learn.microsoft.com/ja-jp/azure/storage/blobs/storage-blob-static-website" },
    { label: "Microsoft Learn: Azure Front Door でのキャッシュ", url: "https://learn.microsoft.com/ja-jp/azure/frontdoor/front-door-caching" },
  ],
  english: {
    summary: "Serve static content such as images, scripts and CSS from storage and an edge cache instead of the application server. The app can concentrate on dynamic requests, and static requests no longer add load or latency to it.",
    objectives: [
      "Compare an app server that handles both static and dynamic requests with one that serves static content from Blob Storage and Front Door, under the same traffic.",
      "See how cache misses, hits and refills after the TTL expires affect the origin and the app's load.",
      "See how long an old version is served after an update under the same URL, and how a purge or a versioned URL avoids it.",
    ],
    architecture: {
      description: "Put static content in an Azure Blob Storage static website (the $web container) and place a caching delivery service such as Azure Front Door in front of it. If the edge cache holds the content, it responds directly. Only on a miss does it fetch from the Blob Storage origin. Dynamic requests reach the app, such as App Service, over a separate route.",
      nodes: [
        { ...azureServices.frontDoor, role: "Caches content at the edge and separates the static route from the dynamic route" },
        { ...azureServices.storageAccounts, role: "The origin: a static website that serves static files with anonymous, read-only access", via: "On a cache miss" },
        { ...azureServices.appService, role: "Handles only dynamic requests and carries none of the static file delivery load", via: "Dynamic route" },
      ],
      response: "From Blob Storage through Front Door to the user: the fetched static content is stored in the cache and returned.",
    },
    notes: [
      "Separating static content frees the app's CPU and bandwidth for dynamic work and shrinks what needs to scale. The cost benefit, however, depends on the compute you avoid, the traffic volume and the cache hit rate. With very little static content, the extra setup can outweigh the gain.",
      "A cache does not know the origin changed. Changing, deleting or restricting origin content does not invalidate cached copies. Publish changed assets under new versioned URLs, and only then deploy the pages that reference them.",
      "A cache purge takes time to propagate and does not clear browser caches. Treat a purge as a fallback for content that cannot use versioned URLs.",
      "A longer TTL raises the hit rate and the share served from the edge, but updates show up later. A shorter TTL keeps content fresher at the price of more misses and more origin requests.",
      "A Blob Storage static website is anonymous and read-only. It does not support authentication or authorization, so consider Azure Static Web Apps if you need them. Headers (such as Cache-Control and those CORS needs) can only be configured through Azure CDN. For private content, use a valet key (a token such as a SAS) and design it so that shared caches do not store it.",
      "Content that differs per user must be generated per request, so this pattern does not suit it. Only GET requests can be cached.",
      <>To give limited access to private resources, combine this with the <a href="#/patterns/valet-key">valet key</a> pattern.</>,
      "The demo uses a single cache with virtual latency and capacity. In practice each edge site has its own cache. The numbers are relative, virtual values, not Azure performance or prices, and they do not guarantee any benefit.",
    ],
    references: [
      { label: "Microsoft Learn: Static Content Hosting pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/static-content-hosting" },
      { label: "Microsoft Learn: Static website hosting in Azure Blob Storage", url: "https://learn.microsoft.com/en-us/azure/storage/blobs/storage-blob-static-website" },
      { label: "Microsoft Learn: Caching with Azure Front Door", url: "https://learn.microsoft.com/en-us/azure/frontdoor/front-door-caching" },
    ],
  },
} satisfies Pattern;
