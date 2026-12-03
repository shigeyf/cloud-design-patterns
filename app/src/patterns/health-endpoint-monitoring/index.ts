import { createCatalogPattern } from "../catalog-factory";
import { HealthEndpointMonitoringDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "health-endpoint-monitoring",
    "englishTitle": "Health Endpoint Monitoring",
    "title": "ヘルスエンドポイント監視",
    "category": "Reliability & Placement",
    "wave": 5,
    "kind": "reliability",
    "summary": "外部から機能点検し、依存先を含む準備状態を判断します。",
    "control": "失敗する依存先数",
    "without": "プロセスの応答だけで正常と判断",
    "withPattern": "生存と準備を分け、依存先も判定",
    "services": [
      "App Service Health Check",
      "App Service",
      "Managed Redis / SQL"
    ],
    "roles": [
      "定期確認",
      "生存・準備の応答",
      "必要な依存先"
    ],
    "note": "ヘルス確認が重い処理や認証情報を漏らさないようにします。"
  } satisfies CatalogEntry;

export const healthEndpointMonitoringPattern = createCatalogPattern(definition, HealthEndpointMonitoringDemo);
