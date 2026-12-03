import { createCatalogPattern } from "../catalog-factory";
import { EdgeWorkloadConfigurationDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "edge-workload-configuration",
    "englishTitle": "Edge Workload Configuration",
    "title": "エッジワークロード構成",
    "category": "Configuration & Access",
    "wave": 6,
    "kind": "consistency",
    "summary": "切断中も動くエッジへ、クラウドを正本とする設定を配信します。",
    "control": "切断時間",
    "without": "設定更新に常時クラウド接続が必要",
    "withPattern": "ローカル設定を保持し、接続後に差分を調整",
    "services": [
      "IoT Hub",
      "Cosmos DB",
      "IoT Edge"
    ],
    "roles": [
      "変更を配送",
      "望ましい構成",
      "ローカル適用と報告"
    ],
    "note": "版不整合、部分適用、長時間切断からのロールバックを扱います。"
  } satisfies CatalogEntry;

export const edgeWorkloadConfigurationPattern = createCatalogPattern(definition, EdgeWorkloadConfigurationDemo);
