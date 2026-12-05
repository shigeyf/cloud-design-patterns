import { createCatalogPattern } from "../catalog-factory";
import { SequentialConvoyDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "sequential-convoy",
    "englishTitle": "Sequential Convoy",
    "title": "シーケンシャルコンボイ",
    "category": "Asynchronous Processing",
    "wave": 2,
    "kind": "delivery",
    "summary": "関連するメッセージの順序だけを保ち、別グループは並列処理します。",
    "control": "同じグループの件数",
    "without": "全体の順序か並列のどちらかを優先",
    "withPattern": "グループ単位の順序を保って別グループを並列化",
    "services": [
      "Service Bus Sessions",
      "Functions",
      "Blob Storage"
    ],
    "roles": [
      "セッション順を保持",
      "グループ単位で処理",
      "結果を保存"
    ],
    "note": "悪化する遅いセッションが全体を止めない設計にします。"
  } satisfies CatalogEntry;

export const sequentialConvoyPattern = createCatalogPattern(definition, SequentialConvoyDemo);
