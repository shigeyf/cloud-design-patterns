import type { Language } from "../../app/language";
import { faultStart, hasConflict, lastFaultStep, regions, writeStep } from "./model";
import type { GeodeConfig, GeodeState, ItemValue, LaneKind, Scenario } from "./model";

export type Observation = "start" | "normal" | "undetected" | "failover" | "restored" | "diverged" | "converged";
export type BackendStatus = "up" | "down" | "off";

export type GeodeCopy = {
  scenarioLabel: string;
  scenarios: Record<Scenario, readonly [name: string, description: string]>;
  fields: Record<"geodes" | "duration" | "lag", string>;
  purpose: string;
  faultNone: string;
  faultActive: (scenario: string) => string;
  schedule: (start: number, end: number) => string;
  lanes: Record<LaneKind, readonly [title: string, description: string]>;
  regions: readonly [string, string, string, string];
  users: string;
  router: readonly [string, string];
  packetLegend: readonly [string, string, string];
  noTarget: string;
  statuses: Record<BackendStatus, string>;
  valueNames: Record<ItemValue, string>;
  userLine: (region: string, target: string | null, latency: number | null) => string;
  backendLine: (region: string, status: Exclude<BackendStatus, "off">, requests: number, value: string | null) => string;
  latencyText: (latency: number | null) => string;
  targetText: (target: string | null) => string;
  requestsText: (requests: number) => string;
  valueText: (value: string) => string;
  metrics: readonly [served: string, failed: string, latency: string, outOfSync: string];
  history: string;
  historyNone: string;
  historyCell: (step: number, latency: number | null, failed: number) => string;
  observation: string;
  observations: Record<Observation, (state: GeodeState, config: GeodeConfig) => string>;
  announce: (step: number) => string;
};

const regionNames = {
  ja: ["北米", "欧州", "アジア", "南米"],
  en: ["N. America", "Europe", "Asia", "S. America"],
} as const satisfies Record<Language, GeodeCopy["regions"]>;

const winnerRegion = (language: Language, state: GeodeState) => {
  const value = state.geodes.writes.at(-1)?.value;
  return value && value !== "initial" ? regionNames[language][regions.indexOf(value)] : "";
};

export const formatLatency = (latency: number | null) => latency === null ? "—" : latency.toFixed(1);
const failedNow = (state: GeodeState, lane: LaneKind) => state[lane].history.at(-1)?.failed ?? 0;

export const geodeCopy = {
  ja: {
    scenarioLabel: "確認するシナリオ",
    scenarios: {
      latency: ["遠いユーザーの遅延", "4 つの地域のユーザーが同じ頻度でアクセスします。左はバックエンドが北米の 1 か所だけ、右は最寄りのジオードが処理します。"],
      outage: ["リージョン障害", "ステップ 3 から北米が停止します。左は唯一のバックエンドが止まります。右は、ルーターがヘルスチェックの結果から北米を外し、ほかのジオードへ振り替えます。"],
      writes: ["同時書き込み", "ステップ 3 に、アジアと欧州のユーザーが同じ項目を書き込みます。各ユーザーは最寄りのジオードに書き込み、ほかのジオードへはレプリケーションで反映されます。競合は、後から書いた方が残る前提（最終書き込み優先）で解決します。値には書き込んだユーザーの地域を表示します。"],
    },
    fields: { geodes: "ジオード数（地域数）", duration: "障害が続くステップ数", lag: "レプリケーションにかかるステップ数" },
    purpose: "北米・欧州・アジア・南米の 4 地域のユーザーが、毎ステップ 2 件ずつ要求を送ります。地域間の遅延は仮想の単位で、距離が遠いほど大きくなります。ジオードは北米、欧州、アジア、南米の順に、設定した数だけ配置します。",
    faultNone: "障害なし",
    faultActive: scenario => `障害発生中: ${scenario}`,
    schedule: (start, end) => `ステップ ${start} から ${end} まで障害が続きます。`,
    lanes: {
      single: ["1 つのリージョンだけのバックエンド", "すべての要求が北米のバックエンドに届きます。遠いユーザーは遅延が大きく、北米が止まると全員が利用できなくなります。"],
      geodes: ["ジオード", "同じ構成を複数の地域に置き、どのジオードもどのユーザーの要求も処理できます。グローバルなルーターが最寄りの正常なジオードへ送り、データはジオード間でレプリケーションされます。"],
    },
    regions: regionNames.ja,
    users: "ユーザー",
    router: ["ルーター", "グローバル"],
    packetLegend: ["要求", "応答（× は失敗）", "レプリケーション中"],
    noTarget: "送信先なし",
    statuses: { up: "正常", down: "停止", off: "未配置" },
    valueNames: { initial: "初期値", na: "北米", eu: "欧州", asia: "アジア", sa: "南米" },
    userLine: (region, target, latency) =>
      `${region}のユーザー: ${target === null ? "送信できる先がありません" : `${target}へ送信`}。${latency === null ? "失敗しました。" : `遅延 ${latency}。`}`,
    backendLine: (region, status, requests, value) =>
      `${region}: ${status === "up" ? "正常" : "停止"}。受けた要求 ${requests} 件。${value === null ? "" : `項目の値: ${value}。`}`,
    latencyText: latency => latency === null ? "失敗" : `遅延 ${latency}`,
    targetText: target => `→ ${target ?? "なし"}`,
    requestsText: requests => `要求 ${requests} 件`,
    valueText: value => `値: ${value}`,
    metrics: ["処理済みの要求", "失敗した要求", "今回の平均遅延", "値が異なるコピー"],
    history: "ステップごとの平均遅延（仮想の単位）",
    historyNone: "まだステップは進んでいません。",
    historyCell: (step, latency, failed) => `ステップ ${step}: 平均遅延 ${formatLatency(latency)}${failed > 0 ? `、失敗 ${failed} 件` : ""}`,
    observation: "観察",
    observations: {
      start: (_, config) => `再生するか 1 ステップ進めてください。${{
        latency: "ユーザーの地域によって遅延が違う様子を比べます。",
        outage: `ステップ ${faultStart} から北米が停止します。`,
        writes: `ステップ ${writeStep} に 2 つの地域で同時に書き込みます。`,
      }[config.scenario]}`,
      normal: state => `左は北米のバックエンドだけが処理するため、遠いユーザーほど遅延が大きく、平均は ${formatLatency(state.single.latency)} です。右は最寄りのジオードが処理し、平均は ${formatLatency(state.geodes.latency)} です。`,
      undetected: state => `北米が停止しました。ルーターはまだ異常に気づいていないため、北米のジオードへ送った ${failedNow(state, "geodes")} 件が失敗します。左は全 ${failedNow(state, "single")} 件が失敗します。`,
      failover: state => `ルーターが北米を外し、残りの正常なジオードが要求を引き受けています。北米のユーザーなど、遅延が増えるユーザーもいますが、失敗は ${failedNow(state, "geodes")} 件です。左は全 ${failedNow(state, "single")} 件が失敗したままです。引き継ぐジオードの容量は、増えた負荷に耐えられるよう確保しておく必要があります。`,
      restored: (state, config) => state.step === lastFaultStep(config) + 1
        ? "北米が復旧しました。ルーターは前回のヘルスチェックの結果で振り分けるため、北米へ戻すのは次のステップです。左は復旧とともに再び処理できます。"
        : "ルーターが北米へ戻し、元の遅延に戻りました。障害の間、右では要求の失敗が最初の 1 ステップに収まりました。",
      diverged: state => hasConflict(state.geodes)
        ? "アジアと欧州のユーザーが、別々のジオードへ同じ項目を書き込みました。レプリケーションが完了するまで、コピーごとに値が違います。左はコピーが 1 つなので食い違いません。"
        : "書き込みを受けたジオードの値だけが新しくなっています。ほかのジオードにはレプリケーションが完了するまで反映されないため、ここで読むと古い値が返ります。",
      converged: state => hasConflict(state.geodes)
        ? `レプリケーションが完了し、すべてのコピーが同じ値に揃いました。最終書き込み優先では、後から書いた${winnerRegion("ja", state)}の書き込みが残り、もう一方の書き込みは失われます。残したい更新は、競合解決をアプリで設計します。`
        : "レプリケーションが完了し、すべてのコピーが同じ値に揃いました。",
    },
    announce: step => `ステップ ${step} が完了しました。`,
  },
  en: {
    scenarioLabel: "Scenario to explore",
    scenarios: {
      latency: ["Latency for distant users", "Users in four regions send requests at the same rate. On the left, the backend is in North America only. On the right, the nearest geode serves each user."],
      outage: ["Region outage", "From step 3, North America goes down. On the left the only backend stops. On the right, the router drops North America based on health checks and redirects traffic to the other geodes."],
      writes: ["Concurrent writes", "At step 3, users in Asia and Europe write the same item. Each user writes to the nearest geode, and the write reaches the other geodes through replication. Conflicts are resolved on the assumption that the later write wins (last write wins). The value shows the region of the user who wrote it."],
    },
    fields: { geodes: "Number of geodes (regions)", duration: "Steps the outage lasts", lag: "Steps replication takes" },
    purpose: "Users in North America, Europe, Asia and South America each send 2 requests per step. Latency between regions is in virtual units and grows with distance. Geodes are deployed in the order North America, Europe, Asia, South America, up to the number you set.",
    faultNone: "No outage",
    faultActive: scenario => `Outage: ${scenario}`,
    schedule: (start, end) => `The outage lasts from step ${start} to step ${end}.`,
    lanes: {
      single: ["A backend in one region only", "Every request reaches the backend in North America. Distant users see higher latency, and when North America goes down nobody can use the service."],
      geodes: ["Geodes", "The same deployment is placed in several regions, and any geode can serve any user's request. A global router sends each request to the nearest healthy geode, and data is replicated between geodes."],
    },
    regions: regionNames.en,
    users: "Users",
    router: ["Router", "global"],
    packetLegend: ["Request", "Response (× means failure)", "Replication in progress"],
    noTarget: "No target",
    statuses: { up: "Healthy", down: "Down", off: "Not deployed" },
    valueNames: { initial: "initial", na: "N. America", eu: "Europe", asia: "Asia", sa: "S. America" },
    userLine: (region, target, latency) =>
      `${region} users: ${target === null ? "no destination available" : `sent to ${target}`}. ${latency === null ? "The request failed." : `Latency ${latency}.`}`,
    backendLine: (region, status, requests, value) =>
      `${region}: ${status === "up" ? "healthy" : "down"}. ${requests} requests received.${value === null ? "" : ` Item value: ${value}.`}`,
    latencyText: latency => latency === null ? "Failed" : `Latency ${latency}`,
    targetText: target => `→ ${target ?? "none"}`,
    requestsText: requests => `${requests} requests`,
    valueText: value => `Value: ${value}`,
    metrics: ["Requests served", "Requests failed", "Average latency now", "Copies with another value"],
    history: "Average latency at each step (virtual units)",
    historyNone: "No steps yet.",
    historyCell: (step, latency, failed) => `Step ${step}: average latency ${formatLatency(latency)}${failed > 0 ? `, ${failed} failed` : ""}`,
    observation: "Observation",
    observations: {
      start: (_, config) => `Press Play or step once. ${{
        latency: "Compare how latency differs by user region.",
        outage: `North America goes down from step ${faultStart}.`,
        writes: `Two regions write at the same time at step ${writeStep}.`,
      }[config.scenario]}`,
      normal: state => `On the left only the North America backend serves requests, so the farther the user, the higher the latency (average ${formatLatency(state.single.latency)}). On the right the nearest geode serves each user (average ${formatLatency(state.geodes.latency)}).`,
      undetected: state => `North America went down. The router has not noticed yet, so the ${failedNow(state, "geodes")} requests it sent to the North America geode fail. On the left all ${failedNow(state, "single")} requests fail.`,
      failover: state => `The router has dropped North America, and the remaining healthy geodes take over. Some users, such as those in North America, see higher latency, but ${failedNow(state, "geodes")} requests fail. On the left all ${failedNow(state, "single")} requests still fail. The geodes that take over must have capacity for the extra load.`,
      restored: (state, config) => state.step === lastFaultStep(config) + 1
        ? "North America has recovered. The router routes by the previous health check, so it sends traffic back at the next step. On the left the service works again as soon as the region recovers."
        : "The router sends traffic back to North America and latency returns to normal. On the right the failed requests were limited to the first step of the outage.",
      diverged: state => hasConflict(state.geodes)
        ? "Users in Asia and Europe wrote the same item to different geodes. Until replication completes, the copies hold different values. The left has a single copy, so it cannot diverge."
        : "Only the geode that took the write has the new value. The others do not see it until replication completes, so a read there returns the old value.",
      converged: state => hasConflict(state.geodes)
        ? `Replication has completed and all copies hold the same value. With last write wins, the later write (${winnerRegion("en", state)}) is kept and the other write is lost. If you need to keep both updates, design conflict resolution in the application.`
        : "Replication has completed and all copies hold the same value.",
    },
    announce: step => `Step ${step} complete.`,
  },
} satisfies Record<Language, GeodeCopy>;

export function observe(state: GeodeState, config: GeodeConfig): Observation {
  if (state.step === 0) return "start";
  if (config.scenario === "outage") {
    if (state.step > lastFaultStep(config)) return "restored";
    if (!state.faultActive) return "normal";
    return state.step === faultStart ? "undetected" : "failover";
  }
  if (config.scenario === "writes" && state.step >= writeStep) {
    return state.geodes.outOfSync > 0 ? "diverged" : "converged";
  }
  return "normal";
}
