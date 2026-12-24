import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";

export const retryPattern = {
  id: "retry",
  title: "再試行",
  englishTitle: "Retry",
  category: "Load & Messaging",
  wave: 1,
  model: "stepped",
  loadDemo: () => import("./Demo").then(module => module.RetryDemo),
  summary: "一時障害で失敗した要求を、待機してから上限付きで再試行します。",
  objectives: [
    "同じ障害条件で、API へ直接送る場合と、プロキシだけが再試行する場合を比較する。",
    "429 の待機指示、対象外エラーの即時終了、継続障害での再試行上限を比較する。",
  ],
  architecture: {
    description: "呼び出し元は1回だけ送信します。プロキシの Azure API Management が、再試行対象のエラーに限り、待機してからバックエンド API への転送をやり直します。",
    nodes: [
      { name: "呼び出し元", role: "リトライ機能なし。1回だけ送信し、応答を待つ" },
      { ...azureServices.apiManagement, role: "retry ポリシーで待機時間と再試行上限を管理する", via: "HTTP 要求を1回送信" },
      { ...azureServices.appService, role: "バックエンド API を実行し、転送された各試行に応答する", via: "転送・再試行" },
    ],
    response: "プロキシが成功結果または打ち切り時のエラーを、呼び出し元に1回だけ返します。",
  },
  notes: [
    "呼び出し元のコードや SDK の設定を変更できるなら、その側で再試行を実装できます。既存アプリや外部製クライアントなど、呼び出し元にリトライ機能を追加開発できない場合は、通信をプロキシ経由にできれば、プロキシに再試行を任せられます。",
    "呼び出し元とプロキシの両方で独立に再試行すると、依存先への負荷が増幅します。",
    "同じ操作を繰り返しても副作用が増えない場合に限り、安全に再試行できます。タイムアウトは、処理されなかったことを保証しません。",
    "同期要求では、個々の試行と待機の合計が呼び出し元のタイムアウト内に収まるように設定します。",
    <>回復が見込めないと分かっているエラーは再試行の対象外にします。一時的と見込んだ障害が長引いた場合も、上限で打ち切ります。複数の要求で失敗が続く場合は<a href="#/patterns/circuit-breaker">サーキットブレーカー</a>による遮断も検討します。</>,
    "デモの待機時間は仮想秒です。通信や処理の時間は含まず、Azure サービスの既定値を示すものではありません。",
  ],
  references: [
    { label: "Microsoft Learn: 再試行パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/retry" },
    { label: "Microsoft Learn: API Management の retry ポリシー", url: "https://learn.microsoft.com/ja-jp/azure/api-management/retry-policy" },
  ],
  english: {
    summary: "Wait and retry a request that failed because of a transient fault, up to a configured limit.",
    objectives: [
      "Compare a direct call with a proxy that retries on the caller’s behalf under the same fault conditions.",
      "Compare honoring a 429 Retry-After, immediately returning a non-retryable error, and capping retries during a persistent outage.",
    ],
    architecture: {
      description: "The caller sends once. Azure API Management acts as a proxy, waiting and forwarding again to the backend API only after eligible failures.",
      nodes: [
        { name: "Caller", role: "No retry logic; sends once and waits for a response" },
        { ...azureServices.apiManagement, role: "Controls backoff and limits through its retry policy", via: "One HTTP request" },
        { ...azureServices.appService, role: "Hosts the backend API, which responds to each forwarded attempt", via: "Forward and retry" },
      ],
      response: "The proxy returns one response to the caller: either the successful result or the error when it stops retrying.",
    },
    notes: [
      "If you can change the caller’s code or SDK settings, you can implement retries there. If you cannot add retry logic to the caller, such as a legacy application or third-party client, the proxy can retry on its behalf as long as you can route its traffic through the proxy.",
      "Independent retries in both the caller and the proxy can amplify backend load.",
      "Only retry operations that can safely be repeated without extra side effects. A timeout does not prove that the operation was never performed.",
      "For synchronous requests, keep the combined time spent on attempts and backoff within the caller’s timeout.",
      <>Do not retry errors known to be permanent. Even failures expected to be temporary can persist, so cap retries. If failures continue across multiple requests, consider a <a href="#/patterns/circuit-breaker">circuit breaker</a>.</>,
      "The demo uses simulated seconds. It excludes network and processing time and does not represent Azure service defaults.",
    ],
    references: [
      { label: "Microsoft Learn: Retry pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/retry" },
      { label: "Microsoft Learn: API Management retry policy", url: "https://learn.microsoft.com/en-us/azure/api-management/retry-policy" },
    ],
  },
} satisfies Pattern;
