import { createCatalogPattern } from "../catalog-factory";
import { PipesAndFiltersDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "pipes-and-filters",
    "englishTitle": "Pipes and Filters",
    "title": "パイプとフィルター",
    "category": "Asynchronous Processing",
    "wave": 2,
    "kind": "delivery",
    "summary": "複雑な処理を再利用可能な連続した段階に分割します。",
    "control": "1段階の遅延",
    "without": "全処理を1つのコンポーネントで直列実行",
    "withPattern": "独立したフィルターを段階的に通過",
    "services": [
      "Service Bus",
      "Logic Apps",
      "Functions"
    ],
    "roles": [
      "各段階をつなぐ",
      "処理を調整",
      "再利用可能な変換"
    ],
    "note": "各段階の再試行可能性、冪等性、監視境界を明確にします。"
  } satisfies CatalogEntry;

export const pipesAndFiltersPattern = createCatalogPattern(definition, PipesAndFiltersDemo);
