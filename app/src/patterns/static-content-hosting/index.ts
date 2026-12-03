import { createCatalogPattern } from "../catalog-factory";
import { StaticContentHostingDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "static-content-hosting",
    "englishTitle": "Static Content Hosting",
    "title": "静的コンテンツホスティング",
    "category": "Reliability & Placement",
    "wave": 5,
    "kind": "delivery",
    "summary": "静的ファイルを配信専用環境から直接提供します。",
    "control": "静的ファイルへの要求率",
    "without": "アプリサーバーが動的処理と静的配信を兼任",
    "withPattern": "静的配信をストレージとCDNへ分離",
    "services": [
      "Front Door / CDN",
      "Static Web Apps",
      "Blob Storage"
    ],
    "roles": [
      "配信入口とキャッシュ",
      "静的アプリ配信",
      "オブジェクトの保管"
    ],
    "note": "キャッシュ無効化、アクセス制御、生成時のバージョンを確認します。"
  } satisfies CatalogEntry;

export const staticContentHostingPattern = createCatalogPattern(definition, StaticContentHostingDemo);
