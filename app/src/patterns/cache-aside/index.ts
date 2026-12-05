import { createCatalogPattern } from "../catalog-factory";
import { CacheAsideDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "cache-aside",
    "englishTitle": "Cache-Aside",
    "title": "キャッシュアサイド",
    "category": "Load & Messaging",
    "wave": 1,
    "kind": "delivery",
    "summary": "読み取り時にキャッシュを使い、未登録データだけを保存先から取得します。",
    "control": "キャッシュ有効時間",
    "without": "常にデータベースから読む",
    "withPattern": "有効な値はキャッシュから即時応答",
    "services": [
      "App Service",
      "Azure Managed Redis",
      "Azure SQL Database"
    ],
    "roles": [
      "参照要求",
      "人気データの一時保管",
      "正本データ"
    ],
    "note": "更新後の無効化・期限切れ・古い値を許容できるかを決めます。"
  } satisfies CatalogEntry;

export const cacheAsidePattern = createCatalogPattern(definition, CacheAsideDemo);
