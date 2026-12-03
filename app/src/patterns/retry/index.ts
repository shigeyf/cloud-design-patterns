import type { Pattern } from "../../app/pattern";
import { RetryDemo } from "./Demo";

export const retryPattern = {
  id: "retry",
  title: "再試行",
  englishTitle: "Retry",
  category: "Load & Messaging",
  wave: 1,
  model: "stepped",
  Demo: RetryDemo,
  summary: "一時障害で失敗した要求を、待機してから上限付きで再試行します。",
  objectives: [
    "同じ障害条件で、再試行あり・なしの結果を比較する。",
    "待機時間が倍になる理由と、継続障害で打ち切る理由を説明する。",
  ],
  architecture: {
    description: "Azure App Service 上の呼び出し元が、一時的な障害に限り再試行します。",
    nodes: [
      { name: "クライアント", role: "処理を要求する" },
      { name: "Azure App Service", role: "待機時間と再試行上限を管理する", via: "HTTP 要求" },
      { name: "依存先 API", role: "処理結果またはエラーを返す", via: "初回の呼び出し、必要なら再試行" },
    ],
    response: "呼び出し元は成功した結果、または再試行を打ち切った時点のエラーを返します。",
  },
  notes: [
    "同じ操作を繰り返しても副作用が増えない場合に限り、安全に再試行できます。タイムアウトは、処理されなかったことを保証しません。",
    "障害が長引くと、再試行は負荷と待ち時間を増やします。継続障害ではサーキットブレーカーによる遮断も検討します。",
    "デモの待機時間は仮想秒です。通信や処理の時間は含まず、Azure サービスの既定値を示すものではありません。",
  ],
  references: [
    { label: "Microsoft Learn: 再試行パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/retry" },
  ],
  english: {
    summary: "Wait and retry a request that failed because of a transient fault, up to a configured limit.",
    objectives: [
      "Compare what happens with and without retries under the same fault conditions.",
      "Explain why backoff doubles and why retries should stop during a persistent outage.",
    ],
    architecture: {
      description: "A caller running on Azure App Service retries only transient failures.",
      nodes: [
        { name: "Client", role: "Requests an operation" },
        { name: "Azure App Service", role: "Controls backoff and the retry limit", via: "HTTP request" },
        { name: "Dependency API", role: "Returns a result or an error", via: "Initial call and retries, if needed" },
      ],
      response: "The caller returns the successful result or the error it receives when it stops retrying.",
    },
    notes: [
      "Only retry operations that can safely be repeated without extra side effects. A timeout does not prove that the operation was never performed.",
      "During a persistent outage, retries add load and wait time. Consider a circuit breaker to stop calls during a sustained failure.",
      "The demo uses simulated seconds. It excludes network and processing time and does not represent Azure service defaults.",
    ],
    references: [
      { label: "Microsoft Learn: Retry pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/retry" },
    ],
  },
} satisfies Pattern;
