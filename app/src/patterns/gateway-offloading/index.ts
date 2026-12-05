import { createCatalogPattern } from "../catalog-factory";
import { GatewayOffloadingDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "gateway-offloading",
    "englishTitle": "Gateway Offloading",
    "title": "ゲートウェイオフロード",
    "category": "API & Integration",
    "wave": 3,
    "kind": "routing",
    "summary": "認証やTLSなどの共通処理をゲートウェイへ移します。",
    "control": "共通処理の数",
    "without": "各サービスで認証・TLSを繰り返す",
    "withPattern": "ゲートウェイで共通処理を一度に実施",
    "services": [
      "Front Door",
      "API Management",
      "Container Apps"
    ],
    "roles": [
      "入口",
      "認証・制限・変換",
      "業務処理"
    ],
    "note": "ゲートウェイの可用性と、サービス間通信の信頼境界も確認します。"
  } satisfies CatalogEntry;

export const gatewayOffloadingPattern = createCatalogPattern(definition, GatewayOffloadingDemo);
