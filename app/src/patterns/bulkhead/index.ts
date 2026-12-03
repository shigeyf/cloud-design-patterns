import type { Pattern } from "../../app/pattern";
import { BulkheadDemo } from "./Demo";

export const bulkheadPattern = {
  id: "bulkhead",
  title: "バルクヘッド",
  englishTitle: "Bulkhead",
  category: "Reliability & Placement",
  wave: 5,
  model: "stepped",
  Demo: BulkheadDemo,
  summary: "処理用の枠を分け、負荷や処理遅延が別のワークロードに波及しにくくします。",
  objectives: [
    "合計枠数を増やさずに、共用プールと専用プールで重要処理の順番待ちを比較する。",
    "両方の仕事量や処理時間、重要処理への割り当てを変え、空き枠と待ち時間のトレードオフを確認する。",
  ],
  architecture: {
    description: "たとえば API が要求を分類し、通常処理と重要処理を別々の Azure Container Apps に振り分けます。各アプリで同時実行数や接続プールを個別に制御します。",
    nodes: [
      { name: "振り分け API", role: "処理の種類を判定する" },
      { name: "Azure Container Apps", role: "通常処理と重要処理のワーカーを別々のアプリで実行し、各プールの同時実行枠を管理する", via: "種類に応じて振り分け" },
      { name: "Azure SQL Database", role: "両方のプールが共有する依存先。接続・処理容量を別途管理する", via: "データ要求" },
    ],
    response: "ワーカーの結果を API 経由で返します。片方のプールが混んでも、もう片方は割り当てられた枠を使えます。",
  },
  notes: [
    "専用枠は空いても他の処理に回せません。分離したプールの運用や、使われない予約容量にコストがかかります。",
    "プールを分けても、データベースなど共通の依存先に障害や過負荷があれば両方に影響します。必要に応じて依存先も分離し、キューに上限を設けます。",
    "デモの枠数・秒数は比較用です。Azure の容量、障害時の挙動、料金を示すものではありません。",
  ],
  references: [
    { label: "Microsoft Learn: バルクヘッド パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/bulkhead" },
  ],
  english: {
    summary: "Partition processing capacity so overload and slow jobs in one workload are less likely to affect another.",
    objectives: [
      "Compare how long critical work queues in a shared pool and separate pools without adding capacity.",
      "Change both workloads' demand and job duration as well as the critical reservation to see the trade-off between idle slots and wait time.",
    ],
    architecture: {
      description: "An API can route normal and critical requests to separate Azure Container Apps. Configure concurrency limits and connection pools independently for each app.",
      nodes: [
        { name: "Routing API", role: "Classifies incoming work" },
        { name: "Azure Container Apps", role: "Run normal and critical workers in separate apps and manage each pool's concurrency", via: "Route by work type" },
        { name: "Azure SQL Database", role: "Shared dependency for both pools; manage connection and processing capacity separately", via: "Data requests" },
      ],
      response: "The API returns the workers' results. A busy pool does not take away the slots reserved for the other pool.",
    },
    notes: [
      "A pool cannot borrow idle slots from the other. Operating separate pools and reserving capacity that can sit idle both carry a cost.",
      "A shared dependency such as a database can still fail or overload and affect both pools. Isolate dependencies where needed and bound queues.",
      "Slots and seconds in this demo illustrate the comparison; they are not Azure capacity, failure behavior, or pricing.",
    ],
    references: [
      { label: "Microsoft Learn: Bulkhead pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/bulkhead" },
    ],
  },
} satisfies Pattern;
