import { createCatalogPattern } from "../catalog-factory";
import { AmbassadorDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "ambassador",
    "englishTitle": "Ambassador",
    "title": "アンバサダー",
    "category": "API & Integration",
    "wave": 3,
    "kind": "routing",
    "summary": "外部通信のための代理をアプリの近くに置きます。",
    "control": "通信回復機能の数",
    "without": "アプリ自身がタイムアウト・ログ・制限を処理",
    "withPattern": "アンバサダーが共通通信処理を代行",
    "services": [
      "App Service",
      "Container sidecar",
      "外部サービス"
    ],
    "roles": [
      "業務コード",
      "通信・監視・再試行",
      "依存先"
    ],
    "note": "代理を経由する遅延と単一障害点の扱いを確認します。"
  } satisfies CatalogEntry;

export const ambassadorPattern = createCatalogPattern(definition, AmbassadorDemo);
