import { createCatalogPattern } from "../catalog-factory";
import { CompensatingTransactionDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "compensating-transaction",
    "englishTitle": "Compensating Transaction",
    "title": "補償トランザクション",
    "category": "Data & Consistency",
    "wave": 4,
    "kind": "consistency",
    "summary": "完了した操作を逆向きの操作で打ち消し、最終的な整合性を回復します。",
    "control": "失敗する途中ステップ",
    "without": "途中までの変更を戻さない",
    "withPattern": "完了済みステップを逆順に補償",
    "services": [
      "Logic Apps",
      "Service Bus",
      "App Service"
    ],
    "roles": [
      "操作を調整",
      "次と補償を通知",
      "各業務操作"
    ],
    "note": "単純な取り消しとは限らず、補償後も監査可能で冪等にします。"
  } satisfies CatalogEntry;

export const compensatingTransactionPattern = createCatalogPattern(definition, CompensatingTransactionDemo);
