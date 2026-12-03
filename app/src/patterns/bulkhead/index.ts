import { createCatalogPattern } from "../catalog-factory";
import { BulkheadDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "bulkhead",
    "englishTitle": "Bulkhead",
    "title": "バルクヘッド",
    "category": "Reliability & Placement",
    "wave": 5,
    "kind": "reliability",
    "summary": "処理資源をプールごとに隔離し、1つの過負荷の波及を防ぎます。",
    "control": "影響を受ける処理量",
    "without": "共通プールで資源を奪い合う",
    "withPattern": "重要処理に専用枠を維持",
    "services": [
      "App Service",
      "Container Apps",
      "Azure SQL Database"
    ],
    "roles": [
      "入力を分類",
      "別々の資源プール",
      "共有下流の上限"
    ],
    "note": "分離するだけでなく、各プールの容量と未使用コストも決めます。"
  } satisfies CatalogEntry;

export const bulkheadPattern = createCatalogPattern(definition, BulkheadDemo);
