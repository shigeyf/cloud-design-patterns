import { createCatalogPattern } from "../catalog-factory";
import { ThrottlingDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "throttling",
    "englishTitle": "Throttling",
    "title": "スロットリング",
    "category": "Load & Messaging",
    "wave": 1,
    "kind": "throughput",
    "summary": "処理能力を保つため、過大な要求を拒否・遅延・縮退させます。",
    "control": "最大処理量",
    "without": "過負荷をそのまま処理",
    "withPattern": "安全な量だけ受理し、残りを制限",
    "services": [
      "クライアント",
      "App Service",
      "Azure SQL Database"
    ],
    "roles": [
      "到着",
      "安全な受理量を判定",
      "保護する下流"
    ],
    "note": "Rate Limiting は利用者ごとの消費、Throttling は保護対象の能力を基準にします。"
  } satisfies CatalogEntry;

export const throttlingPattern = createCatalogPattern(definition, ThrottlingDemo);
