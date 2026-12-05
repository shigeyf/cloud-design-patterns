import { createCatalogPattern } from "../catalog-factory";
import { MaterializedViewDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "materialized-view",
    "englishTitle": "Materialized View",
    "title": "マテリアライズドビュー",
    "category": "Data & Consistency",
    "wave": 4,
    "kind": "consistency",
    "summary": "複数データからあらかじめ検索用の表示を作成します。",
    "control": "更新をまとめる件数",
    "without": "要求時に複数ストアを結合",
    "withPattern": "更新時に読取り向けの結果を準備",
    "services": [
      "Cosmos DB",
      "Functions",
      "Azure SQL Database"
    ],
    "roles": [
      "変更元",
      "集約して更新",
      "読取りビュー"
    ],
    "note": "鮮度と再計算コストを定義し、ビュー再生成の方法を持ちます。"
  } satisfies CatalogEntry;

export const materializedViewPattern = createCatalogPattern(definition, MaterializedViewDemo);
