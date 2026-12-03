import { createCatalogPattern } from "../catalog-factory";
import { GatewayAggregationDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "gateway-aggregation",
    "englishTitle": "Gateway Aggregation",
    "title": "ゲートウェイ集約",
    "category": "API & Integration",
    "wave": 3,
    "kind": "routing",
    "summary": "複数サービスへの呼び出しをゲートウェイで集約します。",
    "control": "バックエンド数",
    "without": "クライアントが各サービスへ個別呼び出し",
    "withPattern": "ゲートウェイが1要求で並列集約",
    "services": [
      "クライアント",
      "API Management",
      "複数の App Service"
    ],
    "roles": [
      "1つの要求",
      "並列呼び出しと集約",
      "個別の応答"
    ],
    "note": "部分失敗の応答方針と、最も遅い下流による待ち時間を設計します。"
  } satisfies CatalogEntry;

export const gatewayAggregationPattern = createCatalogPattern(definition, GatewayAggregationDemo);
