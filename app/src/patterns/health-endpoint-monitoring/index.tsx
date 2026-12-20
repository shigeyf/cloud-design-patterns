import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";
import { HealthEndpointMonitoringDemo } from "./Demo";

export const healthEndpointMonitoringPattern = {
  id: "health-endpoint-monitoring",
  title: "ヘルスエンドポイント監視",
  englishTitle: "Health Endpoint Monitoring",
  category: "Reliability & Placement",
  wave: 5,
  model: "stepped",
  Demo: HealthEndpointMonitoringDemo,
  summary: "アプリが公開する確認用エンドポイントを外部から定期的に呼び、依存先を含めた状態を判断して、異常なインスタンスへの転送を止めます。",
  objectives: [
    "プロセスの死活だけを見る確認と、依存先まで確認するヘルスエンドポイントを、同じ障害で比較する。",
    "連続失敗の回数による検知遅延と、除外・復帰の流れを確認する。",
    "共有する依存先の障害では、インスタンスを除外しても解決しない場面を確認する。",
  ],
  architecture: {
    description: "Application Insights の可用性テストが外部からアプリの /health を定期的に呼びます。App Service のヘルスチェックも同じパスを呼び、連続して失敗したインスタンスをロードバランサーから除外します。/health は、アプリが必須の依存先である SQL Database に接続できるかを確認して応答します。",
    nodes: [
      { ...azureServices.applicationInsights, role: "可用性テストで外部から /health を定期的に呼び、失敗を検知してアラートを出す" },
      { ...azureServices.appService, role: "/health が依存先を確認して 200 または 503 を返す。ヘルスチェックで異常なインスタンスを除外する", via: "定期的な HTTP 要求" },
      { ...azureServices.sqlDatabase, role: "アプリの必須の依存先。/health が接続できるかを確認する", via: "接続の確認" },
    ],
    response: "App Service → 監視：依存先に接続できなければ 503 を返し、監視側が失敗として扱います。",
  },
  notes: [
    "死活確認（/ping）は軽く確実ですが、プロセスが動いていても依存先に接続できない状態は見逃します。/health では、その要求の処理に必須の依存先だけを確認します。任意の依存先（なくても動くキャッシュなど）まで失敗の条件にすると、不要な除外を招きます。",
    "/health が重い処理を行うと、確認自体が負荷になります。確認の応答時間にも上限を設け、認証情報や内部構成を応答に含めないようにします。エンドポイントは IP 制限やネットワーク制限などで保護します。",
    "検知には遅延があります。確認の間隔と、除外までの連続失敗回数の積が、障害に気づくまでの時間です。回数を少なくすると速く除外できますが、一時的な失敗でも除外されやすくなります。App Service のヘルスチェックは 1 分ごとに確認し、除外までの失敗回数を 2〜10 回で設定できます。",
    "共有する依存先が止まると、全インスタンスが異常になり、除外しても要求は救えません。App Service は全インスタンスを除外せず、既定では除外を半数までに制限します。この場合に必要なのは、アラートによる通知と、依存先の復旧や別リージョンへの切り替えです。",
    "ヘルスチェックによる除外は、2 つ以上のインスタンスがあって初めて意味を持ちます。インスタンスが 1 つだけなら、除外しても要求を受ける先がありません。",
    <>障害が続く依存先への呼び出しそのものを止めるには、<a href="#/patterns/circuit-breaker">サーキットブレーカー</a>を併用します。地域全体の障害に備えるなら、<a href="#/patterns/geode">ジオード</a>のように地域ごとに完全な構成を置きます。</>,
    "デモの周期と回数は相対的な仮想値です。Azure での実測値や、検知時間・可用性の保証を示すものではありません。",
  ],
  references: [
    { label: "Microsoft Learn: ヘルス エンドポイント監視パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/health-endpoint-monitoring" },
    { label: "Microsoft Learn: ヘルスチェックで App Service インスタンスの正常性を監視する", url: "https://learn.microsoft.com/ja-jp/azure/app-service/monitor-instances-health-check" },
    { label: "Microsoft Learn: Application Insights による可用性の監視", url: "https://learn.microsoft.com/ja-jp/azure/azure-monitor/app/availability" },
  ],
  english: {
    summary: "Call a health endpoint that the app exposes from outside on a schedule, judge the state including dependencies, and stop routing to unhealthy instances.",
    objectives: [
      "Compare a probe that only checks the process with a health endpoint that also checks dependencies, under the same failure.",
      "See how consecutive-failure counts delay detection, and how exclusion and recovery work.",
      "See when excluding instances cannot help because the dependency is shared.",
    ],
    architecture: {
      description: "An Application Insights availability test calls the app's /health from outside on a schedule. App Service Health check calls the same path and removes instances that keep failing from the load balancer. /health responds based on whether the app can reach SQL Database, a dependency it requires.",
      nodes: [
        { ...azureServices.applicationInsights, role: "Calls /health from outside with an availability test, detects failures and raises alerts" },
        { ...azureServices.appService, role: "/health checks dependencies and returns 200 or 503. Health check excludes unhealthy instances", via: "Scheduled HTTP request" },
        { ...azureServices.sqlDatabase, role: "A required dependency of the app. /health verifies that it can connect", via: "Connection check" },
      ],
      response: "From App Service to the monitor: it returns 503 when it cannot reach the dependency, and the monitor counts that as a failure.",
    },
    notes: [
      "A liveness probe (/ping) is cheap and reliable but misses an instance whose process runs while its dependencies are unreachable. /health should check only the dependencies required to serve the request. Making optional dependencies (such as a cache the app can work without) a failure condition causes needless exclusions.",
      "A heavy /health makes the check itself a load. Bound its response time, keep credentials and internal configuration out of the response, and protect the endpoint with IP or network restrictions.",
      "Detection is delayed. The probe interval multiplied by the consecutive failures required for exclusion is the time until the failure is noticed. Fewer failures exclude faster but also exclude on transient errors more easily. App Service Health check probes every minute and lets you set 2 to 10 failures before exclusion.",
      "When a shared dependency goes down, every instance is unhealthy and excluding them cannot rescue requests. App Service never excludes every instance and by default excludes at most half. What helps here is alerting plus dependency recovery or failover to another region.",
      "Exclusion through Health check is only meaningful with two or more instances. With a single instance there is nowhere else to send requests.",
      <>To stop calling a failing dependency itself, combine this with a <a href="#/patterns/circuit-breaker">circuit breaker</a>. To prepare for a regional outage, place complete deployments in each region as in <a href="#/patterns/geode">Geode</a>.</>,
      "The intervals and counts in the demo are relative, virtual values. They are not Azure measurements and do not indicate detection time or availability guarantees.",
    ],
    references: [
      { label: "Microsoft Learn: Health Endpoint Monitoring pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/health-endpoint-monitoring" },
      { label: "Microsoft Learn: Monitor App Service instances by using Health check", url: "https://learn.microsoft.com/en-us/azure/app-service/monitor-instances-health-check" },
      { label: "Microsoft Learn: Monitor availability with Application Insights", url: "https://learn.microsoft.com/en-us/azure/azure-monitor/app/availability" },
    ],
  },
} satisfies Pattern;
