import { createCatalogPattern } from "../catalog-factory";
import { BackendsForFrontendsDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "backends-for-frontends",
    "englishTitle": "Backends for Frontends",
    "title": "フロントエンド向けバックエンド",
    "category": "API & Integration",
    "wave": 3,
    "kind": "routing",
    "summary": "デバイスや利用者の種類ごとに最適なバックエンドを分けます。",
    "control": "クライアント種類",
    "without": "1つの汎用 API が全形式へ対応",
    "withPattern": "クライアント別 BFF が必要な形に集約",
    "services": [
      "Web / Mobile",
      "App Service BFF",
      "マイクロサービス"
    ],
    "roles": [
      "異なる表示・通信",
      "クライアント向け契約",
      "共有する業務機能"
    ],
    "note": "クライアント依存の処理だけを分け、業務ロジックの重複を避けます。"
  } satisfies CatalogEntry;

export const backendsForFrontendsPattern = createCatalogPattern(definition, BackendsForFrontendsDemo);
