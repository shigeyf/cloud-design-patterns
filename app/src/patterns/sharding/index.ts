import { createCatalogPattern } from "../catalog-factory";
import { ShardingDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "sharding",
    "englishTitle": "Sharding",
    "title": "シャーディング",
    "category": "Data & Consistency",
    "wave": 4,
    "kind": "throughput",
    "summary": "データを複数の水平分割へ振り分け、容量を拡張します。",
    "control": "シャード数",
    "without": "1つのストアへ集中",
    "withPattern": "キーで複数ストアへ分散",
    "services": [
      "App Service",
      "Cosmos DB",
      "Azure SQL Database"
    ],
    "roles": [
      "分割キーを送る",
      "キーに対応するパーティション",
      "シャード参照"
    ],
    "note": "ホットキー、再分割、シャード横断クエリを避けられない例として説明します。"
  } satisfies CatalogEntry;

export const shardingPattern = createCatalogPattern(definition, ShardingDemo);
