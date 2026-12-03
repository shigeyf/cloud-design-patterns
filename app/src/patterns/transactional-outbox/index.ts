import { createCatalogPattern } from "../catalog-factory";
import { TransactionalOutboxDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "transactional-outbox",
    "englishTitle": "Transactional Outbox",
    "title": "トランザクショナルアウトボックス",
    "category": "Data & Consistency",
    "wave": 4,
    "kind": "consistency",
    "summary": "業務データと送信予定のイベントを同じトランザクションへ保存します。",
    "control": "送信前の障害点",
    "without": "DB保存後の別書き込みが失われる",
    "withPattern": "Outbox から再配送し、送信済みを記録",
    "services": [
      "Cosmos DB",
      "Cosmos DB Change Feed",
      "Service Bus"
    ],
    "roles": [
      "状態とイベントを原子的に保存",
      "未配信イベントを検出",
      "イベントを配送"
    ],
    "note": "少なくとも1回の配送になるため、重複排除と消費側の冪等性が必要です。"
  } satisfies CatalogEntry;

export const transactionalOutboxPattern = createCatalogPattern(definition, TransactionalOutboxDemo);
