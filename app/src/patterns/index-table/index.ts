import { createCatalogPattern } from "../catalog-factory";
import { IndexTableDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "index-table",
    "englishTitle": "Index Table",
    "title": "インデックステーブル",
    "category": "Data & Consistency",
    "wave": 4,
    "kind": "consistency",
    "summary": "よく使うキーから正本レコードへの索引を追加し、検索を高速化します。",
    "control": "参照キー数",
    "without": "正本を全件走査",
    "withPattern": "索引キーから対象だけを参照",
    "services": [
      "App Service",
      "Cosmos DB",
      "Azure AI Search"
    ],
    "roles": [
      "検索要求",
      "正本と索引",
      "複合検索索引"
    ],
    "note": "索引の更新コスト、重複、遅延を正本の変更と同時に監視します。"
  } satisfies CatalogEntry;

export const indexTablePattern = createCatalogPattern(definition, IndexTableDemo);
