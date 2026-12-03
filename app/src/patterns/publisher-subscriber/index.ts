import { createCatalogPattern } from "../catalog-factory";
import { PublisherSubscriberDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "publisher-subscriber",
    "englishTitle": "Publisher-Subscriber",
    "title": "パブリッシャー／サブスクライバー",
    "category": "Load & Messaging",
    "wave": 1,
    "kind": "delivery",
    "summary": "送信者を購読者から切り離し、同じイベントを複数先へ通知します。",
    "control": "購読者数",
    "without": "送信者が各受信者を直接呼び出す",
    "withPattern": "1件の発行を各購読が独立受信",
    "services": [
      "Event Grid",
      "Service Bus Topics",
      "購読 Functions"
    ],
    "roles": [
      "変更を発行",
      "購読ごとの配信",
      "互いに独立して反応"
    ],
    "note": "各購読者は重複・順序外れ・再処理を自身で扱えます。"
  } satisfies CatalogEntry;

export const publisherSubscriberPattern = createCatalogPattern(definition, PublisherSubscriberDemo);
