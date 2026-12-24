import type { Language } from "../../app/language";
import type { LaneKind, Scenario, StampsConfig, StampsState, UnitStatus } from "./model";
import { faultStart, lastFaultStep } from "./model";

export type Observation = "start" | "growth" | "overload" | "fault" | "recovered";

export type StampsCopy = {
  scenarioLabel: string;
  scenarios: Record<Scenario, readonly [name: string, description: string]>;
  fields: Record<"capacity" | "growth" | "duration", string>;
  purpose: string;
  faultNone: string;
  faultActive: (scenario: string) => string;
  schedule: (start: number, end: number) => string;
  lanes: Record<LaneKind, readonly [title: string, description: string]>;
  tenants: string;
  router: readonly [string, string];
  request: string;
  response: string;
  slowResponse: string;
  failedResponse: string;
  unitName: (kind: LaneKind, index: number) => string;
  conditions: Record<Scenario | "healthy" | "held", string>;
  notDeployed: string;
  overLimit: (count: number) => string;
  unitLine: (name: string, condition: string, tenants: number, capacity: number, joined: number, affected: number, over: number) => string;
  notDeployedLine: (name: string) => string;
  metrics: readonly [tenants: string, affected: string, peak: string, headroom: string];
  history: string;
  historyNone: string;
  historyCell: (step: number, affected: number) => string;
  observation: string;
  observations: Record<Observation, (state: StampsState, config: StampsConfig) => string>;
  announce: (step: number) => string;
};

const overloaded = (state: StampsState) => Math.max(0, -state.single.headroom);

export const stampsCopy = {
  ja: {
    scenarioLabel: "問題のシナリオ",
    scenarios: {
      outage: ["デプロイ単位の停止", "データベースなど、1 つのデプロイ単位の依存先が止まり、その単位が処理できなくなります。左では唯一のデプロイが、右ではスタンプ 1 が止まります。"],
      rollout: ["不良リリース", "新しいバージョンに不具合があります。左は唯一のデプロイへ展開され、右は最初のスタンプへ先に展開します。そこで失敗が表れたため、残りのスタンプへの展開は保留されます。"],
      noisy: ["ノイジーネイバー", "1 つのテナントが資源を使い切り、同じ環境を共有するテナントの処理が失敗します。右では、そのテナントがいるスタンプ 1 の中に影響が収まります。"],
    },
    fields: { capacity: "1 デプロイの上限テナント数", growth: "1 ステップで増えるテナント数", duration: "問題が続くステップ数" },
    purpose: "同じテナントの増加と同じ問題を、全テナントが 1 つのデプロイを共有する構成と、テナントをスタンプに分ける構成に与えます。1 ステップごとに新しいテナントが加わり、問題はステップ 3 から始まります。デモでは、1 つのデプロイ（スタンプ）が扱える上限を、同じテナント数と仮定します。",
    faultNone: "問題なし",
    faultActive: scenario => `問題発生中: ${scenario}`,
    schedule: (start, end) => `ステップ ${start} から ${end} まで問題が続きます。`,
    lanes: {
      single: ["1 つの環境を全テナントが共有", "すべてのテナントが 1 つのデプロイに載ります。上限を超えると性能が落ち、問題はすべてのテナントに及びます。"],
      stamps: ["デプロイメントスタンプ", "各スタンプは完全な複製で、上限までのテナントを受け持ちます。テナントとスタンプの対応表を持つディレクトリが、新規テナントを空きのある正常なスタンプへ割り当てます。"],
    },
    tenants: "テナント",
    router: ["ルーター", "+ 対応表"],
    request: "リクエスト",
    response: "応答",
    slowResponse: "遅い応答",
    failedResponse: "失敗応答",
    unitName: (kind, index) => kind === "single" ? "単一のデプロイ" : `スタンプ ${index + 1}`,
    conditions: { healthy: "正常", outage: "停止", rollout: "不良リリース", noisy: "ノイジーネイバー", held: "展開を保留" },
    notDeployed: "未デプロイ",
    overLimit: count => `上限を ${count} 超過`,
    unitLine: (name, condition, tenants, capacity, joined, affected, over) =>
      `${name}: ${condition}。テナント ${tenants} / 上限 ${capacity}${joined > 0 ? `（今回 ${joined} 件が加入）` : ""}。${over > 0 ? `上限を ${over} 超過し、性能が落ちています。` : ""}問題の影響を受けたテナントは ${affected} 件。`,
    notDeployedLine: name => `${name}: 未デプロイ。`,
    metrics: ["テナント数", "影響テナント数", "影響範囲の最大値", "収容の余裕"],
    history: "ステップごとに問題の影響を受けたテナント数",
    historyNone: "まだ周期は進んでいません。",
    historyCell: (step, affected) => `ステップ ${step}: ${affected} テナントが影響`,
    observation: "観察",
    observations: {
      start: () => "再生するか 1 ステップ進めてください。テナントが増え、ステップ 3 から問題が起きます。",
      growth: () => "どちらも同じテナントを受け持っています。スタンプの構成では、スタンプが上限に達すると、ディレクトリが新しいスタンプを用意して新規テナントを割り当てます。",
      overload: state => `単一のデプロイは上限を ${overloaded(state)} 超え、性能が落ちています。スタンプの構成は、上限に達したスタンプの代わりに新しいスタンプへ割り当てるため、余裕が保たれています。`,
      fault: (state, config) => {
        const deployed = state.stamps.units.filter(({ tenants }) => tenants > 0).length;
        const cause = {
          outage: `単一のデプロイが止まり、全 ${state.single.affected} テナントが影響を受けます。`,
          rollout: `不良リリースが唯一のデプロイに展開され、全 ${state.single.affected} テナントが影響を受けます。`,
          noisy: `ノイジーネイバーが共有環境の資源を使い切り、全 ${state.single.affected} テナントが影響を受けます。`,
        }[config.scenario];
        const contained = {
          outage: `スタンプの構成では、止まったのはスタンプ 1 だけで、影響は ${state.stamps.affected} テナントです。`,
          rollout: `スタンプの構成では、最初のスタンプで失敗が表れた時点でほかへの展開を保留でき、影響は ${state.stamps.affected} テナントです。`,
          noisy: `スタンプの構成では、影響がスタンプ 1 の ${state.stamps.affected} テナントに収まります。`,
        }[config.scenario];
        return `${cause}${contained}残りの ${deployed - 1} スタンプのテナントは通常どおり処理され、新規テナントは正常なスタンプへ割り当てられます。`;
      },
      recovered: state => `問題が解消しました。影響を受けたテナント数の最大値は、1 つの環境で ${state.single.peak}、スタンプで ${state.stamps.peak} でした。影響範囲を 1 スタンプに限れることが、この構成の狙いです。`,
    },
    announce: step => `ステップ ${step} が完了しました。`,
  },
  en: {
    scenarioLabel: "Problem scenario",
    scenarios: {
      outage: ["Deployment unit outage", "A dependency such as the database of one deployment unit goes down, so that unit cannot serve requests. On the left the only deployment stops, on the right stamp 1 stops."],
      rollout: ["Bad release", "The new version has a defect. On the left it is rolled out to the only deployment; on the right it goes to the first stamp first. The failure shows there, so the rollout to the remaining stamps is held."],
      noisy: ["Noisy neighbor", "One tenant uses up resources, so the tenants sharing that environment fail. On the right, the effect stays within stamp 1, where that tenant lives."],
    },
    fields: { capacity: "Tenant limit of one deployment", growth: "Tenants added per step", duration: "Steps the problem lasts" },
    purpose: "The same tenant growth and the same problem hit a setup where every tenant shares one deployment and a setup that splits tenants into stamps. New tenants join at every step, and the problem starts at step 3. The demo assumes that one deployment (or stamp) can serve the same number of tenants.",
    faultNone: "No problem",
    faultActive: scenario => `Problem: ${scenario}`,
    schedule: (start, end) => `The problem lasts from step ${start} to step ${end}.`,
    lanes: {
      single: ["One environment shared by every tenant", "All tenants run in one deployment. Past its limit it slows down, and a problem reaches every tenant."],
      stamps: ["Deployment stamps", "Each stamp is a complete copy that serves tenants up to its limit. A directory that maps tenants to stamps assigns each new tenant to a healthy stamp with room."],
    },
    tenants: "Tenants",
    router: ["Router", "+ directory"],
    request: "Request",
    response: "Response",
    slowResponse: "Slow response",
    failedResponse: "Failed response",
    unitName: (kind, index) => kind === "single" ? "One deployment" : `Stamp ${index + 1}`,
    conditions: { healthy: "Healthy", outage: "Outage", rollout: "Bad release", noisy: "Noisy neighbor", held: "Release held" },
    notDeployed: "Not deployed",
    overLimit: count => `${count} over the limit`,
    unitLine: (name, condition, tenants, capacity, joined, affected, over) =>
      `${name}: ${condition}. ${tenants} of ${capacity} tenants${joined > 0 ? ` (${joined} joined this step)` : ""}. ${over > 0 ? `${over} over the limit, so performance drops. ` : ""}${affected} tenants affected by the problem.`,
    notDeployedLine: name => `${name}: not deployed.`,
    metrics: ["Tenants", "Tenants affected", "Peak blast radius", "Capacity headroom"],
    history: "Tenants affected by the problem at each step",
    historyNone: "No steps yet.",
    historyCell: (step, affected) => `Step ${step}: ${affected} tenants affected`,
    observation: "Observation",
    observations: {
      start: () => "Press Play or step once. Tenants keep joining, and the problem starts at step 3.",
      growth: () => "Both setups serve the same tenants. In the stamps setup, once a stamp reaches its limit the directory brings up a new stamp and assigns new tenants to it.",
      overload: state => `The single deployment is ${overloaded(state)} over its limit and slows down. The stamps setup assigns tenants to a new stamp when one fills up, so it keeps its headroom.`,
      fault: (state, config) => {
        const deployed = state.stamps.units.filter(({ tenants }) => tenants > 0).length;
        const cause = {
          outage: `The single deployment stops, and all ${state.single.affected} tenants are affected. `,
          rollout: `The bad release reaches the only deployment, and all ${state.single.affected} tenants are affected. `,
          noisy: `The noisy neighbor uses up the shared environment, and all ${state.single.affected} tenants are affected. `,
        }[config.scenario];
        const contained = {
          outage: `With stamps, only stamp 1 stopped, so ${state.stamps.affected} tenants are affected. `,
          rollout: `With stamps, the failure showed in the first stamp and the rollout to the others could be held, so ${state.stamps.affected} tenants are affected. `,
          noisy: `With stamps, the effect stays within the ${state.stamps.affected} tenants of stamp 1. `,
        }[config.scenario];
        return `${cause}${contained}The tenants of the other ${deployed - 1} ${deployed - 1 === 1 ? "stamp" : "stamps"} are served as usual, and new tenants go to a healthy stamp.`;
      },
      recovered: state => `The problem is resolved. The peak number of tenants affected was ${state.single.peak} in one environment and ${state.stamps.peak} with stamps. Limiting the blast radius to one stamp is the point of this pattern.`,
    },
    announce: step => `Step ${step} complete.`,
  },
} satisfies Record<Language, StampsCopy>;

export function observe(state: StampsState, config: StampsConfig): Observation {
  if (state.step === 0) return "start";
  if (state.step > lastFaultStep(config)) return "recovered";
  if (state.faultActive) return "fault";
  return state.step < faultStart && state.single.headroom < 0 ? "overload" : "growth";
}

export function conditionOf(text: StampsCopy, status: UnitStatus, scenario: Scenario) {
  return text.conditions[status === "failing" ? scenario : status];
}
