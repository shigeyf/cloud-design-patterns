import { createCatalogPattern } from "../catalog-factory";
import { FederatedIdentityDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "federated-identity",
    "englishTitle": "Federated Identity",
    "title": "フェデレーション ID",
    "category": "Configuration & Access",
    "wave": 6,
    "kind": "access",
    "summary": "認証を信頼済みの外部 ID プロバイダーへ委任します。",
    "control": "信頼する認証状態",
    "without": "アプリごとに資格情報を保存",
    "withPattern": "外部 IdP のトークンを検証",
    "services": [
      "Microsoft Entra ID",
      "API Management",
      "App Service"
    ],
    "roles": [
      "認証・トークン発行",
      "トークンを検証",
      "認可された処理"
    ],
    "note": "トークンの発行者・対象・期限・失効と、認証と認可の違いを確認します。"
  } satisfies CatalogEntry;

export const federatedIdentityPattern = createCatalogPattern(definition, FederatedIdentityDemo);
