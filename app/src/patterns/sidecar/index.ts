import { createCatalogPattern } from "../catalog-factory";
import { SidecarDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "sidecar",
    "englishTitle": "Sidecar",
    "title": "サイドカー",
    "category": "API & Integration",
    "wave": 3,
    "kind": "routing",
    "summary": "補助機能を別プロセスとして主要コンテナと一緒に配置します。",
    "control": "共通機能の数",
    "without": "各アプリに監視・通信機能を組み込む",
    "withPattern": "サイドカーが同じライフサイクルで補助",
    "services": [
      "Container Apps",
      "Dapr sidecar",
      "外部依存先"
    ],
    "roles": [
      "業務コンテナ",
      "状態・通信の共通機能",
      "接続先"
    ],
    "note": "同じ配置単位でも独立して障害・更新・リソースを監視します。"
  } satisfies CatalogEntry;

export const sidecarPattern = createCatalogPattern(definition, SidecarDemo);
