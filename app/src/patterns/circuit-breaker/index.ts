import type { Pattern } from "../../app/pattern";
import { BreakerDemo } from "./BreakerDemo";

export const breakerPattern = {
  id: "circuit-breaker",
  title: "サーキットブレーカー",
  englishTitle: "Circuit Breaker",
  category: "Reliability",
  wave: 0,
  model: "stepped",
  summary: "障害時に失敗しそうな呼び出しを一時的に止め、復旧を確認してから転送を再開します。",
  objectives: [
    "通常転送する「閉」、すぐに遮断する「開」、試験的に呼び出す「半開」を区別する。",
    "バックエンドでの失敗と、バックエンドに到達する前の遮断を比較する。",
  ],
  Demo: BreakerDemo,
  architecture: {
    description: "ゲートウェイがバックエンドの失敗を観測し、障害中の転送を一時的に止めます。",
    nodes: [
      { name: "クライアント", role: "API を呼び出す" },
      { name: "Azure API Management", role: "バックエンド単位で失敗を数え、転送可否を判定", via: "HTTP で要求" },
      { name: "Azure App Service", role: "バックエンド API を実行", via: "遮断中でなければ転送" },
    ],
    response: "Azure API Management → クライアント：遮断中はバックエンドに転送せず、HTTP 503 を返します。",
  },
  notes: [
    "デモは半開で1件を試します。API Management のバックエンド機能は、設定した遮断時間が経過すると解除され、転送を再開します。デモと同じ半開の挙動を示しているわけではありません。",
    "デモは連続失敗の回数で判定します。実際のルールは時間窓や対象の HTTP ステータスコードを含めて設定します。Consumption レベルではバックエンドのサーキットブレーカーは利用できません。",
  ],
  references: [
    { label: "Microsoft Learn: サーキット ブレーカー パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/circuit-breaker" },
    { label: "Microsoft Learn: API Management のバックエンド", url: "https://learn.microsoft.com/ja-jp/azure/api-management/backends#circuit-breaker" },
  ],
} satisfies Pattern;
