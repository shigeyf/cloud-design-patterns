import { createCatalogPattern } from "../catalog-factory";
import { MessagingBridgeDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "messaging-bridge",
    "englishTitle": "Messaging Bridge",
    "title": "メッセージングブリッジ",
    "category": "Asynchronous Processing",
    "wave": 2,
    "kind": "delivery",
    "summary": "異なるメッセージ基盤間で形式と通信を変換します。",
    "control": "変換するメッセージ数",
    "without": "送信側と受信側が同じ形式を必要とする",
    "withPattern": "ブリッジが形式を変換して転送",
    "services": [
      "Event Hubs",
      "Azure Functions",
      "Service Bus"
    ],
    "roles": [
      "元のイベント",
      "変換・再発行",
      "購読側の形式"
    ],
    "note": "変換失敗・重複・順序・外部キーを仲介点で扱います。"
  } satisfies CatalogEntry;

export const messagingBridgePattern = createCatalogPattern(definition, MessagingBridgeDemo);
