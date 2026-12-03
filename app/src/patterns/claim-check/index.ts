import { createCatalogPattern } from "../catalog-factory";
import { ClaimCheckDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "claim-check",
    "englishTitle": "Claim Check",
    "title": "クレームチェック",
    "category": "Asynchronous Processing",
    "wave": 2,
    "kind": "delivery",
    "summary": "大きなデータを外部保存し、メッセージには参照だけを載せます。",
    "control": "メッセージのデータ量",
    "without": "大きな本文をメッセージへ載せる",
    "withPattern": "本文を保存し、小さな参照を送る",
    "services": [
      "App Service",
      "Blob Storage",
      "Service Bus"
    ],
    "roles": [
      "本文を作成",
      "大きなデータを保持",
      "参照だけを配送"
    ],
    "note": "参照の権限、有効期限、本文と参照のライフサイクルを一緒に管理します。"
  } satisfies CatalogEntry;

export const claimCheckPattern = createCatalogPattern(definition, ClaimCheckDemo);
