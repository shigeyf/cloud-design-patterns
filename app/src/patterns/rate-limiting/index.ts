import { createCatalogPattern } from "../catalog-factory";
import { RateLimitingDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "rate-limiting",
    "englishTitle": "Rate Limiting",
    "title": "レート制限",
    "category": "Load & Messaging",
    "wave": 1,
    "kind": "throughput",
    "summary": "利用者ごとの消費量を制御し、共有資源の公平な利用を守ります。",
    "control": "利用者の上限",
    "without": "総量だけで受け付ける",
    "withPattern": "利用者・契約単位で上限を割り当てる",
    "services": [
      "クライアント",
      "API Management",
      "App Service"
    ],
    "roles": [
      "呼び出し元",
      "利用量と契約を確認",
      "許可された要求を処理"
    ],
    "note": "429 と Retry-After の扱いを利用者との契約として決めます。"
  } satisfies CatalogEntry;

export const rateLimitingPattern = createCatalogPattern(definition, RateLimitingDemo);
