import { createCatalogPattern } from "../catalog-factory";
import { ValetKeyDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "valet-key",
    "englishTitle": "Valet Key",
    "title": "バレットキー",
    "category": "Configuration & Access",
    "wave": 6,
    "kind": "access",
    "summary": "限定された権限・期間で直接アクセスできるキーを発行します。",
    "control": "有効期限と許可操作",
    "without": "アプリを介して毎回データを中継",
    "withPattern": "制限付きキーで必要な操作だけを直接実行",
    "services": [
      "App Service",
      "Microsoft Entra ID",
      "Blob Storage"
    ],
    "roles": [
      "キー発行要求",
      "信頼と短命認証",
      "権限を検証して直接操作"
    ],
    "note": "期限切れ・取り消し・アクセス範囲・監査ログを設計します。"
  } satisfies CatalogEntry;

export const valetKeyPattern = createCatalogPattern(definition, ValetKeyDemo);
