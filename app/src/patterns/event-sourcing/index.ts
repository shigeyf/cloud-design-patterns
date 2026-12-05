import { createCatalogPattern } from "../catalog-factory";
import { EventSourcingDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "event-sourcing",
    "englishTitle": "Event Sourcing",
    "title": "イベントソーシング",
    "category": "Data & Consistency",
    "wave": 4,
    "kind": "consistency",
    "summary": "現在状態だけでなく、変更イベントの履歴を正本として保存します。",
    "control": "再生するイベント数",
    "without": "現在状態だけを上書き",
    "withPattern": "イベント列から任意時点の状態を再構築",
    "services": [
      "Functions",
      "Event Hubs",
      "Cosmos DB"
    ],
    "roles": [
      "イベントを検証",
      "変更履歴を入力",
      "履歴とスナップショット"
    ],
    "note": "イベント契約は追加可能だが書き換えにくく、スナップショットが必要です。"
  } satisfies CatalogEntry;

export const eventSourcingPattern = createCatalogPattern(definition, EventSourcingDemo);
