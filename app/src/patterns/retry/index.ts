import { createCatalogPattern } from "../catalog-factory";
import { RetryDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "retry",
    "englishTitle": "Retry",
    "title": "再試行",
    "category": "Load & Messaging",
    "wave": 1,
    "kind": "reliability",
    "summary": "一時障害が起きた呼び出しを、制限付きで再実行します。",
    "control": "再試行回数",
    "without": "1回だけ呼び出し、失敗で終了",
    "withPattern": "待機して再試行し、一時障害から回復",
    "services": [
      "App Service",
      "Azure API Management",
      "外部 API"
    ],
    "roles": [
      "要求元",
      "バックオフと再試行",
      "一時的に失敗する保護先"
    ],
    "note": "Circuit Breaker と組み合わせ、継続障害では再試行を止めます。"
  } satisfies CatalogEntry;

export const retryPattern = createCatalogPattern(definition, RetryDemo);
