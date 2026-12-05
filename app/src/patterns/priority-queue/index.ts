import { createCatalogPattern } from "../catalog-factory";
import { PriorityQueueDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "priority-queue",
    "englishTitle": "Priority Queue",
    "title": "優先キュー",
    "category": "Asynchronous Processing",
    "wave": 2,
    "kind": "throughput",
    "summary": "緊急度に応じて処理順序を変え、重要な作業を先に進めます。",
    "control": "高優先度の到着率",
    "without": "すべてを到着順に処理",
    "withPattern": "優先度の高い作業を先に取り出す",
    "services": [
      "Service Bus Queues",
      "Functions",
      "Application Insights"
    ],
    "roles": [
      "優先度別の待ち",
      "高優先度を取得",
      "待ち時間を監視"
    ],
    "note": "低優先度の飢餓を防ぎ、優先度の逆転を監視します。"
  } satisfies CatalogEntry;

export const priorityQueuePattern = createCatalogPattern(definition, PriorityQueueDemo);
