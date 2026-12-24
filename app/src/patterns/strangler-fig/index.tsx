import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";

export const stranglerFigPattern = {
  id: "strangler-fig",
  title: "ストラングラーフィグ",
  englishTitle: "Strangler Fig",
  category: "API & Integration",
  wave: 3,
  model: "stepped",
  loadDemo: () => import("./Demo").then(module => module.StranglerFigDemo),
  summary: "レガシーシステムの前にファサードを置き、機能ごとにリクエストを新旧へ振り分けながら少しずつ移行します。移行した機能が増えるほど、レガシーは小さくなっていきます。",
  objectives: [
    "すべてを一度に切り替える方法と、機能ごとに切り替える方法で、不具合が起きたときの戻す範囲を比べる。",
    "ファサードのルーティング表を1行ずつ変えて、新システムが処理する割合が増える様子を追う。",
    "不具合のある機能だけをレガシーへ戻し、正常な機能は新システムに残せることを確認する。",
  ],
  architecture: {
    description: "Azure Front Door がファサードとして、パスごとにリクエストを新旧に振り分けます。移行済みのパスは Azure Container Apps 上の新システムへ、未移行のパスはレガシーアプリケーションへ転送します。",
    nodes: [
      { name: "利用者", role: "これまでと同じ URL でアクセスする。移行を意識しない" },
      { ...azureServices.frontDoor, role: "ファサードとして、パスのパターンに応じて新旧へ振り分ける。移行が進むにつれてルートを増やす", via: "すべてのリクエスト" },
      { ...azureServices.containerApps, role: "移行済みの機能を、新システムとして処理する", via: "移行済みのパス" },
      { name: "レガシーアプリケーション", role: "Front Door から転送された未移行の機能を、引き続き処理する。Azure の外にあってもよい", via: "未移行のパス" },
    ],
    response: "どちらの応答も、同じファサードを通って利用者へ返ります。移行が終わったら、ファサードを外すか、そのまま残すかを決めます。",
  },
  notes: [
    "ファサード自体が単一障害点やボトルネックにならないように、可用性と性能を設計します。経由する場所が増えるぶん、運用と監視の対象も増えます。",
    <>新旧が同じデータを使う場合は、データの同期と整合性が最も難しい点になります。新システムがレガシーを呼び出す場面では、モデルの違いを吸収する<a href="#/patterns/anti-corruption-layer">腐敗防止レイヤー</a>が役立ちます。</>,
    "切り戻しは、元のデータ構造が残っている間だけ簡単です。レガシー側のオブジェクトを削除したあとは、元に戻せなくなることがあります。",
    "新旧が並行して動く期間が長くなると、二重の運用コストがかかります。移行の順番と終わりの時期を、あらかじめ計画します。",
    "リクエストを途中で受け取れない場合、レガシーやその連携部分を変更できない場合、システムが小さい場合、すぐに全体を置き換えたい場合には向きません。",
    <>ファサードの振り分けは、<a href="#/patterns/gateway-routing">ゲートウェイルーティング</a>と同じ考え方です。Azure Front Door のほか、Azure Application Gateway の URL パスベースのルーティングや、Azure API Management でもファサードを実装できます。</>,
    "デモの割合や件数は、学習用に作った仮想の数です。Azure サービスの測定値や性能を示すものではありません。",
  ],
  references: [
    { label: "Microsoft Learn: ストラングラー フィグ パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/strangler-fig" },
    { label: "Microsoft Learn: Azure Front Door のトラフィック ルーティング（ルートの照合）", url: "https://learn.microsoft.com/ja-jp/azure/frontdoor/front-door-route-matching" },
    { label: "Microsoft Learn: Azure Front Door のオリジンとオリジン グループ", url: "https://learn.microsoft.com/ja-jp/azure/frontdoor/origin" },
  ],
  english: {
    summary: "Put a facade in front of the legacy system and route requests to the old or new system feature by feature, migrating gradually. As more features move, the legacy system shrinks.",
    objectives: [
      "Compare how much you can undo when a defect appears with an all-at-once switch and with a feature-by-feature switch.",
      "Follow how changing the facade’s routing table one row at a time increases the share served by the new system.",
      "Confirm that you can route only the defective feature back to legacy and keep the healthy ones on the new system.",
    ],
    architecture: {
      description: "Azure Front Door acts as the facade and routes requests to the old or new system by path. Migrated paths go to the new system on Azure Container Apps, and unmigrated paths go to the legacy application.",
      nodes: [
        { name: "Users", role: "Keep using the same URLs and are unaware of the migration" },
        { ...azureServices.frontDoor, role: "Acts as the facade, routing by path pattern to the old or new system. You add routes as the migration progresses", via: "All requests" },
        { ...azureServices.containerApps, role: "Serves the migrated features as the new system", via: "Migrated paths" },
        { name: "Legacy application", role: "Keeps serving the unmigrated features that Front Door forwards to it. It can sit outside Azure", via: "Unmigrated paths" },
      ],
      response: "Both responses travel back through the same facade to the users. When the migration ends, decide whether to remove the facade or keep it.",
    },
    notes: [
      "Design the facade so that it does not become a single point of failure or a bottleneck. The extra hop also adds to what you operate and monitor.",
      <>When the old and new systems share data, data synchronization and consistency are the hardest part. When the new system calls the legacy system, an <a href="#/patterns/anti-corruption-layer">Anti-Corruption Layer</a> can absorb the model differences.</>,
      "Rolling back is easy only while the original data structures remain. Once you delete the legacy objects, you may no longer be able to go back.",
      "A long period of running both systems in parallel doubles the operating cost. Plan the order of the migration and when it ends in advance.",
      "The pattern is a poor fit when you cannot intercept requests, cannot change the legacy system or its integration points, the system is small, or you need to replace everything quickly.",
      <>Routing at the facade follows the same idea as <a href="#/patterns/gateway-routing">Gateway Routing</a>. Besides Azure Front Door, you can implement the facade with URL path-based routing in Azure Application Gateway or with Azure API Management.</>,
      "The shares and counts in the demo are virtual numbers made for learning. They are not Azure measurements or performance figures.",
    ],
    references: [
      { label: "Microsoft Learn: Strangler Fig pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/strangler-fig" },
      { label: "Microsoft Learn: Azure Front Door traffic routing (route matching)", url: "https://learn.microsoft.com/en-us/azure/frontdoor/front-door-route-matching" },
      { label: "Microsoft Learn: Azure Front Door origins and origin groups", url: "https://learn.microsoft.com/en-us/azure/frontdoor/origin" },
    ],
  },
} satisfies Pattern;
