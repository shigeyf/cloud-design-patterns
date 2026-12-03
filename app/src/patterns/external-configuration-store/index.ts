import { createCatalogPattern } from "../catalog-factory";
import { ExternalConfigurationStoreDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "external-configuration-store",
    "englishTitle": "External Configuration Store",
    "title": "外部構成ストア",
    "category": "Configuration & Access",
    "wave": 6,
    "kind": "delivery",
    "summary": "実行環境の設定をアプリのパッケージから分離します。",
    "control": "変更する設定数",
    "without": "設定変更のたびに再デプロイ",
    "withPattern": "中央ストアから版管理された設定を配信",
    "services": [
      "App Configuration",
      "App Service",
      "Key Vault"
    ],
    "roles": [
      "設定の版と機能フラグ",
      "設定を参照",
      "機密値"
    ],
    "note": "設定変更の検証・承認・ロールバックと秘密情報の配置を分けます。"
  } satisfies CatalogEntry;

export const externalConfigurationStorePattern = createCatalogPattern(definition, ExternalConfigurationStoreDemo);
