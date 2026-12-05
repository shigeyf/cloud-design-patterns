import { createCatalogPattern } from "../catalog-factory";
import { GeodeDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "geode",
    "englishTitle": "Geode",
    "title": "ジオード",
    "category": "Reliability & Placement",
    "wave": 5,
    "kind": "routing",
    "summary": "各地域に同じ操作が可能な完全なノードを置きます。",
    "control": "利用可能リージョン数",
    "without": "単一地域の停止で全体を失う",
    "withPattern": "健全なリージョンへ要求を迂回",
    "services": [
      "Traffic Manager",
      "地域ごとの App Service",
      "geo replica database"
    ],
    "roles": [
      "最適な地域",
      "完全なアプリ階層",
      "地域間の複製"
    ],
    "note": "Deployment Stamps とは利用者の割当と書き込み整合性が異なります。"
  } satisfies CatalogEntry;

export const geodePattern = createCatalogPattern(definition, GeodeDemo);
