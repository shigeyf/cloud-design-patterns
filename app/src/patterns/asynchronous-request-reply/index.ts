import { createCatalogPattern } from "../catalog-factory";
import { AsynchronousRequestReplyDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "asynchronous-request-reply",
    "englishTitle": "Asynchronous Request-Reply",
    "title": "非同期要求／応答",
    "category": "Asynchronous Processing",
    "wave": 2,
    "kind": "delivery",
    "summary": "受付と処理を分け、後から結果を確認できる応答方式にします。",
    "control": "処理に必要な時間",
    "without": "呼び出しを処理完了まで待つ",
    "withPattern": "202 で受付し、状態 URL から結果を確認",
    "services": [
      "API Management",
      "Service Bus",
      "Container Apps"
    ],
    "roles": [
      "入口と状態 API",
      "作業の受付",
      "長時間処理"
    ],
    "note": "受付成功は完了成功ではなく、状態遷移とタイムアウトを契約に含めます。"
  } satisfies CatalogEntry;

export const asynchronousRequestReplyPattern = createCatalogPattern(definition, AsynchronousRequestReplyDemo);
