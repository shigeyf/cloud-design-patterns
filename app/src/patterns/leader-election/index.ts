import { createCatalogPattern } from "../catalog-factory";
import { LeaderElectionDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "leader-election",
    "englishTitle": "Leader Election",
    "title": "リーダー選出",
    "category": "Reliability & Placement",
    "wave": 5,
    "kind": "reliability",
    "summary": "複数インスタンスのうち1つを一時的な調整役に選びます。",
    "control": "参加ノード数",
    "without": "固定コーディネーターに依存",
    "withPattern": "リースが切れたら候補から再選出",
    "services": [
      "Functions",
      "Blob Lease",
      "Cosmos DB"
    ],
    "roles": [
      "候補ノード",
      "排他的リース",
      "結果と期限"
    ],
    "note": "同時に2つが主系と認識する期間を想定し、フェンシングトークンを使います。"
  } satisfies CatalogEntry;

export const leaderElectionPattern = createCatalogPattern(definition, LeaderElectionDemo);
