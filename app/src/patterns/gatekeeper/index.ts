import { createCatalogPattern } from "../catalog-factory";
import { GatekeeperDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "gatekeeper",
    "englishTitle": "Gatekeeper",
    "title": "ゲートキーパー",
    "category": "Configuration & Access",
    "wave": 6,
    "kind": "access",
    "summary": "外部要求を専用の検証ホストで精査し、内部サービスを直接公開しません。",
    "control": "不正要求率",
    "without": "内部サービスへ直接要求を到達",
    "withPattern": "検証後の要求だけを内部へ転送",
    "services": [
      "Application Gateway / WAF",
      "API Management",
      "App Service（Private Endpoint 経由）"
    ],
    "roles": [
      "入口で検査",
      "認証・検証・変換",
      "非公開ネットワーク上の内部バックエンド"
    ],
    "note": "ゲートキーパー自体の攻撃面とバイパス経路を減らします。"
  } satisfies CatalogEntry;

export const gatekeeperPattern = createCatalogPattern(definition, GatekeeperDemo);
