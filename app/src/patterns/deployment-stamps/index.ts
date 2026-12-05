import { createCatalogPattern } from "../catalog-factory";
import { DeploymentStampsDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "deployment-stamps",
    "englishTitle": "Deployment Stamps",
    "title": "デプロイメントスタンプ",
    "category": "Reliability & Placement",
    "wave": 5,
    "kind": "reliability",
    "summary": "利用者群ごとの独立した環境を複製し、障害の影響を区切ります。",
    "control": "利用するスタンプ数",
    "without": "全利用者が1環境を共有",
    "withPattern": "利用者群を独立環境へ割り当て",
    "services": [
      "Front Door",
      "複数の App Service",
      "複数の SQL Database"
    ],
    "roles": [
      "利用者を割り当て",
      "独立した処理",
      "独立したデータ"
    ],
    "note": "利用者の割当、バージョン、容量、データ所在を運用で追跡します。"
  } satisfies CatalogEntry;

export const deploymentStampsPattern = createCatalogPattern(definition, DeploymentStampsDemo);
