import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";

export const ambassadorPattern = {
  id: "ambassador",
  title: "アンバサダー",
  englishTitle: "Ambassador",
  category: "API & Integration",
  wave: 3,
  model: "stepped",
  loadDemo: () => import("./Demo").then(module => module.AmbassadorDemo),
  summary: "アプリに代わってリモートサービスを呼び出す補助プロセスを、アプリと同じホストに置きます。再試行・ログ・TLS などの接続処理を、アプリを変更せずに追加できます。",
  objectives: [
    "同じ障害条件で、アプリが直接呼び出す場合と、ambassador が代行する場合を比較する。",
    "アプリのコードを変えずに、一時的な障害の吸収と、すべての試行のログ記録が得られることを確認する。",
    "継続障害では再試行に上限があり、リモートへの試行が増えることと、中継による待ち時間のコストを確認する。",
  ],
  architecture: {
    description: "アプリは Azure Container Apps のコンテナーアプリのメインコンテナーとして動き、ambassador は同じコンテナーアプリ内のサイドカーコンテナーとして並べます。アプリは ambassador にだけ呼び出しを送り、ambassador がリモートサービスへの転送、再試行、ログ出力を担います。",
    nodes: [
      { name: "クライアントアプリ", role: "変更しない既存アプリ。リモートサービス宛ての呼び出しを、同じホストの ambassador に素のまま送る" },
      { ...azureServices.containerApps, role: "アプリのコンテナーと ambassador のサイドカーコンテナーを同じコンテナーアプリに置き、ネットワークとライフサイクルを共有する", via: "ホスト内の呼び出し" },
      { ...azureServices.appService, role: "呼び出し先のリモートサービス（API）をホストする", via: "再試行付きで転送" },
      { ...azureServices.monitor, role: "ambassador が標準出力に書いた試行ログなど、コンテナーのコンソールログを保存して分析する", via: "コンソールログ" },
    ],
    response: "リモートサービスの応答は ambassador を通ってアプリに戻ります。ambassador は成功した結果、または再試行を打ち切ったときのエラーを、アプリに1回だけ返します。",
  },
  notes: [
    "ambassador はアプリとリモートサービスの間に1ホップを加えます。デモでも、正常時の待ち時間はわずかに増えます。通信の遅延が重要な経路や、1つの言語だけが使う機能では、クライアントライブラリのほうが適する場合があります。",
    "インスタンスごとに ambassador のリソースが必要です。複数のプロセスで共有する構成にするか、インスタンスごとに置くかは、配置のしやすさと障害の影響範囲を見比べて決めます。",
    "ambassador に再試行を任せても安全なのは、操作を繰り返しても副作用が増えない場合だけです。再試行しない指定や上限を、アプリから ambassador に伝える仕組みも検討します。",
    <>継続障害は再試行では回復しません。デモのとおり、リモートへの試行が増えるだけです。失敗が続くなら<a href="#/patterns/circuit-breaker">サーキットブレーカー</a>を併用し、再試行の考え方は<a href="#/patterns/retry">再試行</a>で確認します。</>,
    <>コンテナー環境では、ambassador を<a href="#/patterns/sidecar">サイドカー</a>として配置できます。サイドカーが補助機能全般の配置方法であるのに対し、ambassador は、アプリの外向きの呼び出しを代行する役割に絞った使い方です。</>,
    "プラットフォームがサービスメッシュなどで mTLS やトラフィック管理を提供しているなら、独自の ambassador を作らずにそれを使います。アプリとの深い統合が必要な機能も、ambassador には向きません。",
    "デモの待ち時間と件数は、相対的な仮想値です。Azure サービスの実測値や既定値を示すものではありません。",
  ],
  references: [
    { label: "Microsoft Learn: アンバサダー パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/ambassador" },
    { label: "Microsoft Learn: Azure Container Apps のコンテナー（サイドカーコンテナー）", url: "https://learn.microsoft.com/ja-jp/azure/container-apps/containers" },
    { label: "Microsoft Learn: Azure Container Apps のログの監視", url: "https://learn.microsoft.com/ja-jp/azure/container-apps/log-monitoring" },
  ],
  english: {
    summary: "Place a helper process on the same host as the app to call remote services on its behalf. It adds retry, logging, TLS, and other connectivity handling without changing the app.",
    objectives: [
      "Compare an app calling a remote service directly with an ambassador calling on its behalf under the same fault conditions.",
      "See that transient faults are absorbed and every attempt is logged without changing the app code.",
      "See that retries have a limit during a persistent outage, that they add attempts to the remote service, and what the extra hop costs in wait time.",
    ],
    architecture: {
      description: "The app runs as the main container of an Azure Container Apps container app, with the ambassador as a sidecar container in the same app. The app sends calls only to the ambassador, which forwards them to the remote service, retries, and writes logs.",
      nodes: [
        { name: "Client app", role: "An existing app you do not modify. It sends plain calls addressed to the remote service to the ambassador on the same host" },
        { ...azureServices.containerApps, role: "Runs the app container and the ambassador sidecar container in the same container app, sharing network and lifecycle", via: "Call within the host" },
        { ...azureServices.appService, role: "Hosts the remote service (API) being called", via: "Forward with retries" },
        { ...azureServices.monitor, role: "Stores and analyzes container console logs, such as the attempt logs the ambassador writes to standard output", via: "Console logs" },
      ],
      response: "The remote service’s response flows back through the ambassador. The ambassador returns one result to the app: the successful response, or the error when it stops retrying.",
    },
    notes: [
      "The ambassador adds one hop between the app and the remote service, and the demo shows a slightly longer wait even when the service is healthy. For latency-critical paths, or features used by only one language, a client library may fit better.",
      "Each instance needs resources for its ambassador. Choose between sharing one among several processes and giving each instance its own by weighing ease of deployment against the blast radius of a failure.",
      "Delegating retries to an ambassador is safe only when repeating the operation causes no extra side effects. Consider letting the app tell the ambassador not to retry or what limit to use.",
      <>Retries do not cure a persistent outage. As the demo shows, they only add attempts to the remote service. If failures continue, add a <a href="#/patterns/circuit-breaker">circuit breaker</a>, and see <a href="#/patterns/retry">Retry</a> for the retry logic itself.</>,
      <>In containerized environments, you can deploy an ambassador as a <a href="#/patterns/sidecar">sidecar</a>. Sidecar is the general way to deploy supporting features beside an app; an ambassador is the narrower use of one for the app’s outbound calls.</>,
      "If your platform already provides mTLS and traffic management, for example through a service mesh, use that instead of building your own ambassador. Features that need deep integration with the app also do not fit an ambassador.",
      "The demo’s wait times and counts are relative, virtual values. They are not Azure measurements or service defaults.",
    ],
    references: [
      { label: "Microsoft Learn: Ambassador pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/ambassador" },
      { label: "Microsoft Learn: Containers in Azure Container Apps (sidecar containers)", url: "https://learn.microsoft.com/en-us/azure/container-apps/containers" },
      { label: "Microsoft Learn: Monitor logs in Azure Container Apps", url: "https://learn.microsoft.com/en-us/azure/container-apps/log-monitoring" },
    ],
  },
} satisfies Pattern;
