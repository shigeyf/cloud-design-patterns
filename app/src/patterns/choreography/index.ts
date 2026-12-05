import { createCatalogPattern } from "../catalog-factory";
import { ChoreographyDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "choreography",
    "englishTitle": "Choreography",
    "title": "コレオグラフィー",
    "category": "Asynchronous Processing",
    "wave": 2,
    "kind": "delivery",
    "summary": "中央制御なしに、各サービスがイベントに応じて次の処理を始めます。",
    "control": "参加サービス数",
    "without": "中央から各サービスへ直接指示",
    "withPattern": "各サービスが独立してイベントに反応",
    "services": [
      "Event Grid",
      "Functions",
      "Logic Apps"
    ],
    "roles": [
      "イベント配信",
      "参加サービス",
      "外部接続を実行"
    ],
    "note": "イベント契約、相関 ID、追跡・補償を共通化します。"
  } satisfies CatalogEntry;

export const choreographyPattern = createCatalogPattern(definition, ChoreographyDemo);
