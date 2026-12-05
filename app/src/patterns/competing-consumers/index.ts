import { createCatalogPattern } from "../catalog-factory";
import { CompetingConsumersDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "competing-consumers",
    "englishTitle": "Competing Consumers",
    "title": "競合コンシューマー",
    "category": "Load & Messaging",
    "wave": 1,
    "kind": "throughput",
    "summary": "同じキューを複数ワーカーが分担し、処理能力を増やします。",
    "control": "並列ワーカー数",
    "without": "1ワーカーが順に処理",
    "withPattern": "複数ワーカーが別々のメッセージを処理",
    "services": [
      "Service Bus",
      "Azure Functions",
      "Azure SQL Database"
    ],
    "roles": [
      "待ち行列",
      "並列ワーカー",
      "処理結果"
    ],
    "note": "追加スケールは下流の安全な並列度を超えないようにします。"
  } satisfies CatalogEntry;

export const competingConsumersPattern = createCatalogPattern(definition, CompetingConsumersDemo);
