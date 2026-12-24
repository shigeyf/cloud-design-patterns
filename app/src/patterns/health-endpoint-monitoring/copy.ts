import type { Language } from "../../app/language";
import type { HealthConfig, HealthState, Probe, ProbeKind, Scenario } from "./model";
import { faultStart, lastFaultStep } from "./model";

export type Observation = "start" | "healthy" | "detecting" | "excluded" | "kept" | "recovered";

export type HealthCopy = {
  scenarioLabel: string;
  scenarios: Record<Scenario, readonly [name: string, description: string]>;
  fields: Record<"threshold" | "duration", string>;
  purpose: string;
  faultNone: string;
  faultActive: (scenario: string) => string;
  schedule: (start: number, end: number) => string;
  lanes: Record<ProbeKind, readonly [title: string, description: string]>;
  users: string;
  balancer: readonly [string, string];
  instance: (name: string) => string;
  conditions: Record<Scenario | "healthy", string>;
  rotation: readonly [inRotation: string, excluded: string];
  probe: (kind: ProbeKind, result: Probe) => string;
  probePending: string;
  trafficLegend: string;
  probeLegend: string;
  responseLegend: string;
  instanceLine: (name: string, condition: string, probe: string, failed: number, threshold: number, rotation: string, routed: number, errors: number) => string;
  metrics: readonly [served: string, errors: string, excluded: string];
  history: string;
  historyNone: string;
  historyCell: (step: number, errors: number) => string;
  observation: string;
  observations: Record<Observation, (scenario: Scenario, threshold: number) => string>;
  announce: (step: number) => string;
};

export const healthCopy = {
  ja: {
    scenarioLabel: "障害のシナリオ",
    scenarios: {
      crash: ["プロセス停止", "App B のプロセスが停止し、/ping にも /health にも応答しません。"],
      dependency: ["依存先の障害（App B のみ）", "App B だけ SQL に接続できません。プロセスは動いているので、/ping は 200 を返します。"],
      shared: ["共有する依存先の障害", "SQL 自体が止まり、App A と App B の両方が失敗します。"],
    },
    fields: { threshold: "除外までの連続失敗回数（回）", duration: "障害が続くステップ数" },
    purpose: "同じ障害を、死活確認だけの構成とヘルスエンドポイント監視の構成に与えます。1 ステップは 1 回の確認周期で、各周期に 4 件の要求が届きます。要求はロードバランサーが、受信中のインスタンスへ順に振り分けます。",
    faultNone: "障害なし",
    faultActive: scenario => `障害中: ${scenario}`,
    schedule: (start, end) => `ステップ ${start} から ${end} まで障害が続きます。`,
    lanes: {
      ping: ["死活確認のみ（/ping）", "プロセスが HTTP に応答するかだけを見ます。SQL に接続できるかは確認しません。"],
      deep: ["ヘルスエンドポイント監視（/health）", "SQL への接続まで確認し、連続して失敗したインスタンスをロードバランサーが除外します。"],
    },
    users: "利用者",
    balancer: ["ロード", "バランサー"],
    instance: name => `アプリ ${name}`,
    conditions: { healthy: "正常", crash: "プロセス停止", dependency: "SQL 接続不可", shared: "SQL 停止" },
    rotation: ["受信中", "除外中"],
    probe: (kind, result) => `${kind === "ping" ? "/ping" : "/health"} → ${result === "timeout" ? "応答なし" : result}`,
    probePending: "未確認",
    trafficLegend: "利用者の要求",
    probeLegend: "ヘルス確認",
    responseLegend: "確認の応答（応答なしは戻らない）",
    instanceLine: (name, condition, probe, failed, threshold, rotation, routed, errors) =>
      `${name}: ${condition}。確認結果 ${probe}（連続失敗 ${Math.min(failed, threshold)} / ${threshold}）。${rotation}。今回の要求 ${routed} 件のうち ${errors} 件が失敗。`,
    metrics: ["成功した要求", "失敗した要求", "除外中のインスタンス"],
    history: "周期ごとの失敗した要求数",
    historyNone: "まだ要求は届いていません。",
    historyCell: (step, errors) => `ステップ ${step}: 失敗 ${errors} 件`,
    observation: "観察",
    observations: {
      start: () => "再生するか 1 ステップ進めてください。ステップ 2 で障害が始まります。",
      healthy: () => "障害前は、どちらの構成でも全件成功します。違いは障害が起きたときに現れます。",
      detecting: (scenario, threshold) => scenario === "crash"
        ? `プロセス停止は、/ping でも /health でも検知できます。ただし連続失敗が ${threshold} 回に達するまでは、停止した App B にも要求が届き、失敗します。`
        : `/health は 503 を返し始めましたが、連続失敗が ${threshold} 回に達するまで App B は除外されません。この検知遅延の間は、要求が失敗します。/ping は 200 のままです。`,
      excluded: scenario => scenario === "crash"
        ? "どちらの構成でも、停止した App B は除外されました。プロセスの停止だけなら、死活確認でも検知できます。"
        : "/health の連続失敗で App B が除外され、要求は App A だけに届きます。失敗は止まりました。/ping は 200 を返し続けるため、App B への要求と失敗が続いています。",
      kept: () => "共有する SQL が止まると、全インスタンスが 503 を返します。App Service は全インスタンスを除外しないため、除外しても救えず、要求は失敗し続けます。この場合は、アラートによる通知と、依存先の復旧や別リージョンへの切り替えが必要です。",
      recovered: scenario => scenario === "shared"
        ? "SQL が復旧し、どちらの構成でも要求は再び成功します。"
        : `障害が解消し、確認が 200 に戻ると、除外されていた App B はロードバランサーに戻ります。${scenario === "dependency" ? "死活確認のみの構成は、障害中ずっと失敗を受け続けました。" : ""}`,
    },
    announce: step => `ステップ ${step} の確認が完了しました。`,
  },
  en: {
    scenarioLabel: "Failure scenario",
    scenarios: {
      crash: ["Process crash", "App B's process stops, so it answers neither /ping nor /health."],
      dependency: ["Dependency failure (App B only)", "Only App B cannot reach SQL. Its process is running, so /ping still returns 200."],
      shared: ["Shared dependency failure", "SQL itself is down, so both App A and App B fail."],
    },
    fields: { threshold: "Consecutive failures before exclusion", duration: "Steps the failure lasts" },
    purpose: "The same failure hits a liveness-only setup and a health endpoint monitoring setup. One step is one probe interval, and 4 requests arrive per interval. The load balancer spreads them across the instances that are in rotation.",
    faultNone: "No failure",
    faultActive: scenario => `Failing: ${scenario}`,
    schedule: (start, end) => `The failure lasts from step ${start} to step ${end}.`,
    lanes: {
      ping: ["Liveness only (/ping)", "Checks only that the process answers HTTP. It does not check the connection to SQL."],
      deep: ["Health endpoint monitoring (/health)", "Also checks the SQL connection, and the load balancer excludes an instance after consecutive failures."],
    },
    users: "Users",
    balancer: ["Load", "balancer"],
    instance: name => `App ${name}`,
    conditions: { healthy: "Healthy", crash: "Process down", dependency: "SQL unreachable", shared: "SQL down" },
    rotation: ["In rotation", "Excluded"],
    probe: (kind, result) => `${kind === "ping" ? "/ping" : "/health"} → ${result === "timeout" ? "no response" : result}`,
    probePending: "Not checked",
    trafficLegend: "User request",
    probeLegend: "Health probe",
    responseLegend: "Probe response (none on timeout)",
    instanceLine: (name, condition, probe, failed, threshold, rotation, routed, errors) =>
      `${name}: ${condition}. Probe ${probe} (${Math.min(failed, threshold)} of ${threshold} consecutive failures). ${rotation}. ${errors} of ${routed} requests this interval failed.`,
    metrics: ["Succeeded requests", "Failed requests", "Excluded instances"],
    history: "Failed requests per interval",
    historyNone: "No requests yet.",
    historyCell: (step, errors) => `Step ${step}: ${errors} failed`,
    observation: "Observation",
    observations: {
      start: () => "Press Play or step once. The failure starts at step 2.",
      healthy: () => "Before the failure, both setups succeed on every request. The difference shows up when something breaks.",
      detecting: (scenario, threshold) => scenario === "crash"
        ? `A crashed process is detected by /ping and /health alike. Until ${threshold} consecutive failures accumulate, requests still reach the stopped App B and fail.`
        : `/health has started to return 503, but App B stays in rotation until ${threshold} consecutive failures accumulate. Requests fail during this detection delay. /ping still returns 200.`,
      excluded: scenario => scenario === "crash"
        ? "Both setups excluded the stopped App B. A liveness probe is enough to detect a stopped process."
        : "Consecutive /health failures excluded App B, so requests reach only App A and the errors stopped. /ping keeps returning 200, so requests keep reaching App B and failing.",
      kept: () => "When the shared SQL goes down, every instance returns 503. App Service never excludes every instance, so exclusion cannot rescue requests and they keep failing. This case needs alerting plus dependency recovery or failover to another region.",
      recovered: scenario => scenario === "shared"
        ? "SQL has recovered, and requests succeed again in both setups."
        : `Once the failure is fixed and the probe returns 200, the excluded App B rejoins the load balancer.${scenario === "dependency" ? " The liveness-only setup kept absorbing failures for the whole outage." : ""}`,
    },
    announce: step => `Step ${step} probe complete.`,
  },
} satisfies Record<Language, HealthCopy>;

export function observe(state: HealthState, config: HealthConfig): Observation {
  if (state.step === 0) return "start";
  if (state.step < faultStart) return "healthy";
  if (state.step > lastFaultStep(config)) return "recovered";
  if (state.deep.instances.some(instance => !instance.inRotation)) return "excluded";
  if (state.deep.instances.every(instance => instance.failedProbes >= config.threshold)) return "kept";
  return "detecting";
}
