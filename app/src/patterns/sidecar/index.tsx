import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";

export const sidecarPattern = {
  id: "sidecar",
  title: "サイドカー",
  englishTitle: "Sidecar",
  category: "API & Integration",
  wave: 3,
  model: "stepped",
  loadDemo: () => import("./Demo").then(module => module.SidecarDemo),
  summary: "ログやメトリックの転送などの補助機能を、アプリとは別のプロセスとして同じホストに並べます。アプリのコードを変えずに、どの言語のアプリにも機能を追加でき、補助機能の障害からアプリを分離できます。",
  objectives: [
    "補助機能をライブラリとして組み込む場合と、サイドカーとして並べる場合で、導入時のコード変更と保守する実装の数を比較する。",
    "ヘルパーに不具合が起きたとき、プロセスを共有する場合としない場合でアプリへの影響が変わることを確認する。",
    "サイドカーでもライフサイクルは結合したままで、分離できるのはコードの変更とビルドの範囲だと理解する。",
  ],
  architecture: {
    description: "アプリは Azure Container Apps のコンテナーアプリのメインコンテナーとして動き、補助機能はサイドカーコンテナーとして同じコンテナーアプリに並べます。2 つのコンテナーは同じレプリカで、ディスクとネットワークを共有し、同じライフサイクルで動きます。",
    nodes: [
      { name: "アプリ（任意の言語）", role: "業務ロジックだけを持つ。ログは標準出力や共有ボリュームに書き、転送の実装は持たない" },
      { ...azureServices.containerApps, role: "アプリのコンテナーとサイドカーコンテナーを同じレプリカに置き、ディスク、ネットワーク、ライフサイクルを共有する", via: "共有ボリューム" },
      { ...azureServices.monitor, role: "サイドカーが転送したログやメトリックを保存して分析する", via: "ログの転送" },
    ],
    response: "サイドカーはアプリとは別のコンテナーとして失敗し、再起動します。アプリへの応答は、サイドカーを待たずに返ります。",
  },
  notes: [
    "サイドカーはインスタンスごとに追加のリソースを使います。小さなアプリや、機能が軽い場合は、コストに見合わないことがあります。コンテナーごとに cpu と memory の上限を設定して、ヘルパーの影響を抑えます。",
    "アプリとサイドカーの間の通信は、プロセス間通信になります。頻繁にやり取りする機能は、遅延や複雑さが増えるため、ライブラリのほうが向く場合があります。",
    "アプリとサイドカーは同じライフサイクルで動きます。サイドカーのイメージを更新するとテンプレートが変わり、新しいリビジョンが作られるため、アプリのレプリカも再展開されます。アプリとは別にスケールや更新をしたい機能は、独立したサービスにします。",
    "サイドカーとアプリのバージョンの組み合わせが増えます。アプリが期待するサイドカーの API やデータ形式との互換性を、配置時に確認します。",
    "ヘルパーの障害からアプリの可用性を守れても、ヘルパー自身の出力（ログやメトリック）は失われます。デモでも、テレメトリの欠落は両方式で同じです。",
    <>サイドカーのうち、アプリの外向きの呼び出しを代行するものが<a href="#/patterns/ambassador">アンバサダー</a>です。サイドカーは補助機能全般を並べる配置方法で、アンバサダーはその代表的な使い方の 1 つです。</>,
    "プラットフォームが同じ機能をすでに提供している場合や、サービスメッシュなどで足りる場合は、独自のサイドカーを作らずにそれを使います。",
    "デモの件数や時点は、相対的な仮想値です。Azure サービスの実測値や既定値を示すものではありません。",
  ],
  references: [
    { label: "Microsoft Learn: サイドカー パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/sidecar" },
    { label: "Microsoft Learn: Azure Container Apps のコンテナー（サイドカーコンテナー）", url: "https://learn.microsoft.com/ja-jp/azure/container-apps/containers" },
    { label: "Microsoft Learn: Azure Container Apps のストレージ マウント", url: "https://learn.microsoft.com/ja-jp/azure/container-apps/storage-mounts" },
  ],
  english: {
    summary: "Run a supporting feature, such as log and metric forwarding, as a separate process on the same host as the app. You add the feature to apps in any language without changing their code, and a helper failure stays isolated from the app.",
    objectives: [
      "Compare the code changes and the number of implementations to maintain when a supporting feature is a library versus a sidecar.",
      "See how a helper failure affects the app when the process is shared and when it is not.",
      "Understand that the lifecycle stays coupled even with a sidecar; what you separate is the code change and build scope.",
    ],
    architecture: {
      description: "The app runs as the main container of an Azure Container Apps container app, and the supporting feature runs beside it as a sidecar container. Both containers are in the same replica, share disk and network, and follow the same lifecycle.",
      nodes: [
        { name: "App (any language)", role: "Holds only business logic. It writes logs to standard output or a shared volume and has no forwarding code" },
        { ...azureServices.containerApps, role: "Runs the app container and the sidecar container in the same replica, sharing disk, network, and lifecycle", via: "Shared volume" },
        { ...azureServices.monitor, role: "Stores and analyzes the logs and metrics the sidecar forwards", via: "Log forwarding" },
      ],
      response: "The sidecar fails and restarts as a container separate from the app. Responses to the app’s callers return without waiting for the sidecar.",
    },
    notes: [
      "A sidecar uses extra resources in every instance. For a small app or a lightweight feature the cost may not be worth it. Set cpu and memory limits per container to limit the helper’s impact.",
      "Communication between the app and the sidecar is inter-process communication. For features that interact very frequently, the added latency and complexity may make a library the better fit.",
      "The app and sidecar share one lifecycle. Updating the sidecar image changes the template and creates a new revision, so the app’s replicas are rolled out again. A feature that needs to scale or update independently of the app should be a separate service.",
      "Combinations of sidecar and app versions multiply. Check at deployment time that the sidecar’s API and data formats are compatible with what the app expects.",
      "Isolation can protect the app’s availability from a helper failure, but the helper’s own output, such as logs and metrics, is still lost. The demo shows the same telemetry gap in both lanes.",
      <>A sidecar that proxies the app’s outbound calls is an <a href="#/patterns/ambassador">ambassador</a>. Sidecar is the general way to deploy supporting features beside an app; the ambassador is one common use of it.</>,
      "If the platform already provides the feature, or a service mesh covers it, use that instead of building your own sidecar.",
      "The demo’s counts and ticks are relative, virtual values. They are not Azure measurements or service defaults.",
    ],
    references: [
      { label: "Microsoft Learn: Sidecar pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/sidecar" },
      { label: "Microsoft Learn: Containers in Azure Container Apps (sidecar containers)", url: "https://learn.microsoft.com/en-us/azure/container-apps/containers" },
      { label: "Microsoft Learn: Use storage mounts in Azure Container Apps", url: "https://learn.microsoft.com/en-us/azure/container-apps/storage-mounts" },
    ],
  },
} satisfies Pattern;
