import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";
import { ComputeResourceConsolidationDemo } from "./Demo";

export const computeResourceConsolidationPattern = {
  id: "compute-resource-consolidation",
  title: "コンピューティングリソース統合",
  englishTitle: "Compute Resource Consolidation",
  category: "Reliability & Placement",
  wave: 5,
  model: "stepped",
  Demo: ComputeResourceConsolidationDemo,
  summary: "ほとんど遊んでいる小さなタスクを、専用の計算単位ごとに置くのをやめ、1 つの計算単位にまとめます。使用率が上がり、ホストの数に比例するコストと管理の手間を減らせます。",
  objectives: [
    "タスクごとに専用ホストを置く構成と、1 つの共有ホストへ統合した構成を、同じ負荷で比べる。",
    "ピークがずれるタスクなら統合が有利で、ピークが重なるタスクでは共有ホストが不足することを確認する。",
    "1 つのタスクの暴走が、同じホストのほかのタスクを巻き込む様子と、取り分の上限による隔離を確認する。",
  ],
  architecture: {
    description: "App Service では、1 つの App Service プランに複数のアプリを配置すると、アプリは同じ VM インスタンスを共有します。Azure Container Apps では、複数のコンテナーアプリを同じ環境に置けます。どちらの場合も、Azure Monitor で使用状況を測り、どのタスクを同居させるかを判断します。",
    nodes: [
      { ...azureServices.appService, role: "1 つのプランに複数のアプリを配置する。プランのインスタンスを、同じプランのアプリが共有する" },
      { ...azureServices.containerApps, role: "複数のコンテナーアプリを同じ環境に配置する。同じ環境のアプリは仮想ネットワークとログの出力先を共有する", via: "コンテナーなら" },
      { ...azureServices.monitor, role: "タスクごとの使用状況を計測し、同居させてよいタスクを見極める材料にする", via: "使用状況の計測" },
    ],
    response: "Azure Monitor → 配置の見直し：計測した使用状況をもとに、同居させるタスクの組み合わせを調整します。",
  },
  notes: [
    "統合の利点は、遊んでいる計算資源を減らすことです。ただし、同じホストに置いたタスクは、容量・障害・セキュリティの文脈・デプロイの単位を共有します。コストと独立性を交換する設計です。",
    "ピークが重なるタスクや、どちらも CPU やメモリを大量に使うタスクを同居させると、競合して全体が遅くなります。同居させる前に、運用の中でタスクごとの使用状況を計測し、組み合わせを決めます。",
    "スケールの要件が異なるタスクは同居に向きません。App Service プランのアプリは、プランと一緒にスケールします。頻繁に需要が急増するタスクのために台数を増やすと、遊んでいる別のタスクの分まで増えます。",
    "1 つのタスクの異常（起動の失敗、暴走、メモリ不足など）が、同じホストのほかのタスクに波及します。重要で高い耐障害性を求める処理や、機密データを扱う処理、独立した環境が必要な処理は、統合に向きません。",
    "1 つのタスクを更新するたびに、同じホストの全タスクの再起動や再展開が必要になる場合があります。リリースの頻度が大きく異なるタスクは分けます。",
    <>タスクごとに使える取り分を決め、暴走の影響を閉じ込めるには、<a href="#/patterns/bulkhead">バルクヘッド</a>の考え方を併用します。デモの「取り分の上限」は、その考え方を単純化したものです。</>,
    "デモのホスト数・容量・需要は、相対的な仮想値です。Azure の実際の料金や性能を示すものではなく、コスト削減の大きさを保証するものでもありません。",
  ],
  references: [
    { label: "Microsoft Learn: コンピューティング リソース統合パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/compute-resource-consolidation" },
    { label: "Microsoft Learn: Azure App Service プラン", url: "https://learn.microsoft.com/ja-jp/azure/app-service/overview-hosting-plans" },
    { label: "Microsoft Learn: Azure Container Apps の環境", url: "https://learn.microsoft.com/ja-jp/azure/container-apps/environment" },
  ],
  english: {
    summary: "Instead of giving every mostly idle task its own computational unit, consolidate them into one. Utilization rises, and the cost and management effort that grow with the number of hosts shrink.",
    objectives: [
      "Compare a dedicated host per task with one consolidated shared host under the same load.",
      "See that consolidation wins when peaks occur at different times, and that the shared host falls short when peaks overlap.",
      "See how one runaway task drags down its neighbors on the same host, and how a cap on each task's share isolates it.",
    ],
    architecture: {
      description: "In App Service, apps placed in the same App Service plan share the plan's VM instances. In Azure Container Apps, you can deploy several container apps to the same environment. In both cases, Azure Monitor measures usage so you can decide which tasks to co-locate.",
      nodes: [
        { ...azureServices.appService, role: "Hosts several apps in one plan. The apps in a plan share the plan's instances" },
        { ...azureServices.containerApps, role: "Hosts several container apps in the same environment. Apps in an environment share its virtual network and log destination", via: "For containers" },
        { ...azureServices.monitor, role: "Measures each task's usage and provides the evidence for which tasks may share a host", via: "Usage measurement" },
      ],
      response: "From Azure Monitor back to placement: the measured usage drives adjustments to which tasks are co-located.",
    },
    notes: [
      "The benefit of consolidation is less idle compute. The cost is that tasks on the same host share capacity, failures, security context and deployment unit. You trade independence for cost.",
      "Tasks whose peaks overlap, or that both use a lot of CPU or memory, contend when co-located and slow each other down. Measure each task's usage in production first, then decide the combinations.",
      "Tasks with different scaling needs don't belong together. Apps in an App Service plan scale together with the plan, so adding instances for a task with frequent demand surges also adds them for the idle tasks.",
      "A fault in one task (a failed start, a runaway loop, running out of memory) can spill over to the others on the same host. Critical operations that need high fault tolerance, tasks that handle sensitive data, and tasks that need their own isolated environment are poor candidates.",
      "Updating one task can require restarting or redeploying every task on the host. Keep tasks with very different release cadences apart.",
      <>To bound each task's share and contain a runaway task, combine this with the <a href="#/patterns/bulkhead">bulkhead</a> idea. The demo's “cap on each share” is a simplified version of it.</>,
      "The host counts, capacities and demand in the demo are relative, virtual values. They are not Azure prices or performance figures and do not guarantee any amount of cost savings.",
    ],
    references: [
      { label: "Microsoft Learn: Compute Resource Consolidation pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/compute-resource-consolidation" },
      { label: "Microsoft Learn: Azure App Service plans", url: "https://learn.microsoft.com/en-us/azure/app-service/overview-hosting-plans" },
      { label: "Microsoft Learn: Azure Container Apps environments", url: "https://learn.microsoft.com/en-us/azure/container-apps/environment" },
    ],
  },
} satisfies Pattern;
