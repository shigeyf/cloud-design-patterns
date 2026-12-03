import { createCatalogPattern } from "../catalog-factory";
import { GatewayRoutingDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "gateway-routing",
    "englishTitle": "Gateway Routing",
    "title": "ゲートウェイルーティング",
    "category": "API & Integration",
    "wave": 3,
    "kind": "routing",
    "summary": "1つの入口から要求内容に応じて複数バックエンドへ転送します。",
    "control": "バックエンド候補数",
    "without": "クライアントが対象 API を直接選択",
    "withPattern": "ゲートウェイが健全性と経路で転送先を決定",
    "services": [
      "Front Door",
      "API Management",
      "App Service"
    ],
    "roles": [
      "地理的入口",
      "ルールに基づく転送",
      "対象サービス"
    ],
    "note": "バージョン、リージョン、ヘルス状態による経路を明示します。"
  } satisfies CatalogEntry;

export const gatewayRoutingPattern = createCatalogPattern(definition, GatewayRoutingDemo);
