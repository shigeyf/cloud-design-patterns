import { createCatalogPattern } from "../catalog-factory";
import { CqrsDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "cqrs",
    "englishTitle": "CQRS",
    "title": "コマンドクエリ責務分離",
    "category": "Data & Consistency",
    "wave": 4,
    "kind": "consistency",
    "summary": "書き込みモデルと読み取りモデルを分け、それぞれに最適化します。",
    "control": "投影の遅延",
    "without": "1モデルで更新と検索を処理",
    "withPattern": "コマンド後に読み取りモデルを更新",
    "services": [
      "App Service",
      "Azure SQL Database",
      "Cosmos DB"
    ],
    "roles": [
      "コマンド",
      "変更の正本",
      "検索向け投影"
    ],
    "note": "読み取りの即時一貫性を前提にせず、遅延の SLA を示します。"
  } satisfies CatalogEntry;

export const cqrsPattern = createCatalogPattern(definition, CqrsDemo);
