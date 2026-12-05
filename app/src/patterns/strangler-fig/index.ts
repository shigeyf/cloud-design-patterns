import { createCatalogPattern } from "../catalog-factory";
import { StranglerFigDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "strangler-fig",
    "englishTitle": "Strangler Fig",
    "title": "ストラングラーフィグ",
    "category": "API & Integration",
    "wave": 3,
    "kind": "routing",
    "summary": "機能を段階的に新システムへ移し、最後に旧システムを停止します。",
    "control": "新システムへ移した割合",
    "without": "一括移行し、切り替え時に大きなリスク",
    "withPattern": "入口で機能単位に新旧を振り分け",
    "services": [
      "Front Door",
      "Container Apps",
      "レガシー VM"
    ],
    "roles": [
      "段階ルーティング",
      "新しい実装",
      "まだ移行しない機能"
    ],
    "note": "切り替え割合だけでなく、差分検証とロールバック時間を観測します。"
  } satisfies CatalogEntry;

export const stranglerFigPattern = createCatalogPattern(definition, StranglerFigDemo);
