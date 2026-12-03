import { createCatalogPattern } from "../catalog-factory";
import { QuarantineDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "quarantine",
    "englishTitle": "Quarantine",
    "title": "検疫",
    "category": "Configuration & Access",
    "wave": 6,
    "kind": "access",
    "summary": "外部成果物を隔離して検査し、基準を満たしたものだけ利用します。",
    "control": "疑わしい成果物の割合",
    "without": "外部成果物を確認なしで取り込む",
    "withPattern": "隔離・検査後に信頼済み領域へ昇格",
    "services": [
      "Blob Storage",
      "Defender for Cloud",
      "Container Registry"
    ],
    "roles": [
      "未信頼の受領",
      "検査と判定",
      "承認済みを保管"
    ],
    "note": "出所、スキャン結果、署名、再検査の期限を残します。"
  } satisfies CatalogEntry;

export const quarantinePattern = createCatalogPattern(definition, QuarantineDemo);
