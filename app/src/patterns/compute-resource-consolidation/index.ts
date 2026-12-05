import { createCatalogPattern } from "../catalog-factory";
import { ComputeResourceConsolidationDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "compute-resource-consolidation",
    "englishTitle": "Compute Resource Consolidation",
    "title": "コンピューティングリソース統合",
    "category": "Reliability & Placement",
    "wave": 5,
    "kind": "throughput",
    "summary": "小さな作業をまとめ、未使用の計算資源を減らします。",
    "control": "同居させる処理数",
    "without": "処理ごとに余剰の計算単位",
    "withPattern": "余剰を共有し、1単位の使用率を上げる",
    "services": [
      "Azure Functions",
      "Container Apps",
      "Azure Monitor"
    ],
    "roles": [
      "小さな処理",
      "共有できるホスト",
      "干渉を監視"
    ],
    "note": "コスト節約と障害・資源競合の独立性を交換条件として比べます。"
  } satisfies CatalogEntry;

export const computeResourceConsolidationPattern = createCatalogPattern(definition, ComputeResourceConsolidationDemo);
