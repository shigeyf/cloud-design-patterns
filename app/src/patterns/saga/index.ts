import { createCatalogPattern } from "../catalog-factory";
import { SagaDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "saga",
    "englishTitle": "Saga",
    "title": "Saga",
    "category": "Data & Consistency",
    "wave": 4,
    "kind": "consistency",
    "summary": "分散したローカルトランザクションを順に進め、失敗時は補償します。",
    "control": "処理段階数",
    "without": "分散した一括トランザクションを期待",
    "withPattern": "段階ごとに完了し、失敗時に補償",
    "services": [
      "Logic Apps",
      "Service Bus",
      "複数の App Service"
    ],
    "roles": [
      "状態機械",
      "イベントと命令",
      "各業務トランザクション"
    ],
    "note": "ピボット取引、再試行、途中の一貫性を含む状態を保存します。"
  } satisfies CatalogEntry;

export const sagaPattern = createCatalogPattern(definition, SagaDemo);
