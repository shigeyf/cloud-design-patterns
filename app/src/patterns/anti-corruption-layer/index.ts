import { createCatalogPattern } from "../catalog-factory";
import { AntiCorruptionLayerDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "anti-corruption-layer",
    "englishTitle": "Anti-Corruption Layer",
    "title": "腐敗防止レイヤー",
    "category": "API & Integration",
    "wave": 3,
    "kind": "routing",
    "summary": "新旧の意味モデルを変換し、旧システムの語彙の侵入を防ぎます。",
    "control": "変換が必要な項目数",
    "without": "旧モデルを新しい業務コードへ直接渡す",
    "withPattern": "変換層が新しいモデルへ適応",
    "services": [
      "新しい App Service",
      "Azure Functions",
      "レガシーシステム"
    ],
    "roles": [
      "明確な業務モデル",
      "モデルを変換",
      "既存の契約"
    ],
    "note": "変換の欠損・意味差分をテストし、移行後に層を削除できるようにします。"
  } satisfies CatalogEntry;

export const antiCorruptionLayerPattern = createCatalogPattern(definition, AntiCorruptionLayerDemo);
