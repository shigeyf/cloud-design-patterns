import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";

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
    "Retry と組み合わせ、遮断によって依存先への再試行が止まる場面を確認する。",
  ],
  loadDemo: () => import("./BreakerDemo").then(module => module.BreakerDemo),
  architecture: {
    description: "Azure API Management がバックエンドの失敗を観測します。設定した失敗条件に達すると、遮断時間が経過するまで Azure App Service に要求を送りません。",
    nodes: [
      { name: "クライアント", role: "API を呼び出す" },
      { ...azureServices.apiManagement, role: "バックエンドごとに失敗のルールと遮断時間を適用", via: "HTTP 要求" },
      { ...azureServices.appService, role: "遮断されなかった要求をバックエンド API で処理", via: "非遮断時に転送" },
    ],
    response: "Azure API Management → クライアント：遮断中はバックエンドに転送せず、HTTP 503 を返します。",
  },
  notes: [
    "サーキットブレーカーは障害そのものを直しません。復旧直後も遮断期間が残っていれば、本来成功する要求が遮断されます。",
    "組み合わせデモでは、API での失敗を1回だけ即時再試行し、ブレーカーの遮断は再試行対象にしません。実システムでは失敗の種類に応じて待機時間や上限も設定します。",
    "デモは遮断時間が終わると自動で半開になり、次の要求1件を試験的に送ります。運用者の操作は不要です。API Management のバックエンド機能は、設定した遮断時間が経過すると転送を再開します。デモと同じ半開の挙動を示しているわけではありません。",
    "デモは連続失敗の回数で判定します。実際のルールでは、失敗を集計する期間や、失敗として扱う HTTP ステータスコードなどを設定します。Consumption レベルではバックエンドのサーキットブレーカーは利用できません。",
  ],
  references: [
    { label: "Microsoft Learn: サーキット ブレーカー パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/circuit-breaker" },
    { label: "Microsoft Learn: API Management のバックエンド", url: "https://learn.microsoft.com/ja-jp/azure/api-management/backends#circuit-breaker" },
  ],
  english: {
    summary: "Temporarily stop forwarding calls likely to fail, then check whether the dependency has recovered.",
    objectives: [
      "Distinguish closed (forwarding), open (blocking), and half-open (trial call).",
      "Compare a failure at the backend with a call blocked before it gets there.",
      "Combine with Retry to see when the breaker prevents a retry from reaching the dependency.",
    ],
    architecture: {
      description: "Azure API Management observes backend failures. Once the failure rule trips, the gateway stops forwarding to Azure App Service for the configured duration.",
      nodes: [
        { name: "Client", role: "Calls the API" },
        { ...azureServices.apiManagement, role: "Applies the failure rule and trip duration per backend", via: "HTTP request" },
        { ...azureServices.appService, role: "Hosts the backend API that handles calls let through by the breaker", via: "Forward if closed" },
      ],
      response: "When its breaker is open, Azure API Management returns HTTP 503 without forwarding the call.",
    },
    notes: [
      "The breaker does not fix the outage. While it stays open, it can block requests that would succeed just after recovery.",
      "The combined demo makes one immediate retry after an API failure and never retries a rejection from the breaker. In a real system, tune backoff and limits for the failure type.",
      "The demo automatically goes half-open when cooldown ends and uses the next request as a probe. No operator action is needed. Azure API Management resumes forwarding after the configured trip duration, which is not the same half-open behavior.",
      "The demo counts consecutive failures. Actual API Management rules can specify the period over which failures are counted and the HTTP status codes treated as failures. The backend circuit breaker is not available in the Consumption tier.",
    ],
    references: [
      { label: "Microsoft Learn: Circuit Breaker pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker" },
      { label: "Microsoft Learn: API Management backends", url: "https://learn.microsoft.com/en-us/azure/api-management/backends#circuit-breaker" },
    ],
  },
} satisfies Pattern;
