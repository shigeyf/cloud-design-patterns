import type { Language } from "../../app/language";
import type { Health, LeaderConfig, LeaderState, LeaseAction, Note, Role, Scenario } from "./model";
import { faultStart, instanceNames } from "./model";

export type Observation = "start" | Note | "summary";
export type BaselineKind = "fixed" | "all";
type Context = { scenario: Scenario; holder: string; expiresAt: number; gaps: readonly [baseline: number, election: number]; duplicates: readonly [baseline: number, election: number] };

export type LeaderCopy = {
  scenarioLabel: string;
  scenarios: Record<Scenario, readonly [name: string, description: string]>;
  fields: Record<"lease" | "outage", string>;
  purpose: string;
  settingsNote: (renewEvery: number) => string;
  faultNone: string;
  faultActive: (scenario: string) => string;
  schedule: (start: number, end: number) => string;
  lanes: { baseline: Record<BaselineKind, readonly [title: string, description: string]>; election: readonly [title: string, description: string] };
  instance: (name: string) => string;
  health: Record<Health, string>;
  roles: Record<Role, string>;
  actions: Record<LeaseAction, string>;
  lease: { title: string; none: string; holder: (name: string) => string; expires: (step: number) => string; expired: string };
  target: { title: string; none: string; by: (names: string) => string; states: Record<"ok" | "duplicate" | "stopped", string> };
  instanceLine: (name: string, health: string, role: string, action: string, executed: boolean) => string;
  metrics: readonly [worked: string, gaps: string, duplicates: string];
  history: string;
  historyNone: string;
  historyCell: (step: number, executors: string) => string;
  historyGap: string;
  observation: string;
  observations: Record<Observation, (context: Context) => string>;
  announce: (step: number) => string;
};

export const leaderCopy = {
  ja: {
    scenarioLabel: "障害のシナリオ",
    scenarios: {
      crash: ["リーダーのクラッシュ（左は固定コーディネーター）", "インスタンス A がクラッシュし、しばらくして再起動します。左は A を固定の調整役にした構成です。"],
      uncoordinated: ["リーダーのクラッシュ（左は全員が実行）", "A がクラッシュします。左は調整をせず、3 つのインスタンスがすべて同じジョブを実行する構成です。"],
      stall: ["リーダーの一時停止（リース失効後に復帰）", "A が一時停止して応答しなくなり、後で再開します。A は停止中に自分のリースが失効したことを知りません。右は復帰後の書き込みを防ぐ仕組みを持ちません。"],
      guarded: ["リーダーの一時停止（リース期限を確認）", "上と同じ一時停止です。右の A は、書き込む前に自分のリースの期限を確認します。"],
    },
    fields: { lease: "リースの有効期間（ステップ）", outage: "障害が続くステップ数" },
    purpose: "同じインスタンス障害を、調整のない構成と、リース（排他的なロック）でリーダーを選ぶ構成に与えます。ジョブは 1 ステップにつき 1 回だけ実行されるべき処理（定期バッチなど）です。",
    settingsNote: renewEvery => `デモの前提: 候補は毎ステップ取得を試み、リーダーは ${renewEvery} ステップごとに更新します（有効期間のおよそ 3 分の 1）。同時に取得を試みた場合は A、B、C の順に成功します。`,
    faultNone: "障害なし",
    faultActive: scenario => `障害中: ${scenario}`,
    schedule: (start, end) => `ステップ ${start} から ${end} まで A に障害が続きます。`,
    lanes: {
      baseline: {
        fixed: ["固定コーディネーター（リーダー選出なし）", "A をコーディネーターに固定します。A が止まると、戻るまで誰も代わりになりません。"],
        all: ["調整なし（全員が実行）", "すべてのインスタンスが同じジョブを実行します。止まりにくい代わりに、同じ処理が重複します。"],
      },
      election: ["リーダー選出（Blob リース）", "リースを取得した 1 つだけが実行します。更新が止まるとリースが失効し、別のインスタンスが取得します。"],
    },
    instance: name => `インスタンス ${name}`,
    health: { up: "稼働中", down: "クラッシュ中", stalled: "一時停止中" },
    roles: { leader: "リーダー", candidate: "候補（待機）", stale: "古いリーダー", coordinator: "固定の調整役", idle: "待機", worker: "ジョブを実行", none: "—" },
    actions: {
      none: "リースの操作なし",
      acquired: "リースを取得",
      renewed: "リースを更新",
      refused: "取得を試みたが、ほかが保持中のため拒否",
      lost: "更新が拒否され、リーダーをやめた",
      stopped: "自分のリースの期限切れを確認して実行を中止",
    },
    lease: { title: "Blob リース", none: "保持者なし", holder: name => `保持者: ${name}`, expires: step => `ステップ ${step} に失効`, expired: "失効済み" },
    target: { title: "ジョブの実行", none: "実行: なし", by: names => `実行: ${names}`, states: { ok: "1 つだけが実行", duplicate: "重複して実行", stopped: "処理が止まっている" } },
    instanceLine: (name, health, role, action, executed) =>
      `${name}: ${health}。役割は「${role}」。${action}。${executed ? "今回ジョブを実行しました。" : "今回ジョブは実行していません。"}`,
    metrics: ["処理が進んだステップ", "処理が止まったステップ", "重複した実行"],
    history: "ステップごとにジョブを実行したインスタンス",
    historyNone: "まだ実行されていません。",
    historyCell: (step, executors) => `ステップ ${step}: ${executors}`,
    historyGap: "なし",
    observation: "観察",
    observations: {
      start: () => `再生するか 1 ステップ進めてください。ステップ ${faultStart} でインスタンス A に障害が起きます。`,
      elected: ({ scenario }) => `3 つのインスタンスが同時にリースの取得を試み、取得できた A だけがリーダーになりました。B と C は拒否されます。${scenario === "uncoordinated" ? "左は調整がないので、3 つとも同じジョブを実行しています。" : "左は A を固定の調整役にしているので、同じく A だけが実行します。"}`,
      steady: ({ holder }) => `${holder} がリースを更新しながらジョブを実行しています。ほかのインスタンスは取得を試みて拒否され続けます。`,
      waiting: ({ scenario, expiresAt }) => `リーダーが応答しませんが、リースはステップ ${expiresAt} まで有効です。ほかのインスタンスは取得を拒否され、失効するまでジョブを実行できません。この空白が切り替え時間で、リースの有効期間に左右されます。${scenario === "uncoordinated" ? "左は残りのインスタンスが実行を続けますが、重複は続きます。" : scenario === "crash" ? "左は A が戻るまで誰も代わりをしません。" : "左は A が復帰するまで処理が止まります。"}`,
      failover: ({ holder }) => `リースが失効し、${holder} が新しくリースを取得してリーダーになりました。処理が再開しました。`,
      reacquired: ({ holder }) => `${holder} が、失効したリースを再び取得してリーダーに戻りました。ほかのインスタンスより先に取得できたため、リーダーは交代していません。`,
      stale: () => "復帰した A は、停止中に自分のリースが失効したことを知らず、リーダーのつもりで書き込みました。同じ時刻に新しいリーダーも実行しているため、ジョブが重複しています（スプリットブレイン）。A は次の更新が拒否されて初めてリーダーをやめました。リースの失効は古いプロセスを止めません。",
      stopped: () => "復帰した A は、書き込む前に自分のリースの期限を確認し、失効していたので実行を中止しました。重複は起きていません。リソース側でも古いリーダーの書き込みを拒否できると、さらに確実です。",
      resumed: () => "A はリースが失効する前に復帰しました。まだ保持者なので更新でき、リーダーは交代しません。切り替えが起きるのは、リースが失効した場合だけです。ただし停止していた間、処理は止まっていました。",
      summary: ({ scenario, gaps, duplicates }) => {
        const lesson = scenario === "uncoordinated"
          ? "調整がなければ処理は止まりませんが、同じジョブが重複し続けます。リーダー選出は実行を 1 つに絞りつつ、障害時に引き継ぎます。"
          : scenario === "guarded"
            ? "古いリーダーが自分のリース期限を確認して書き込みを止めたので、重複しませんでした。"
            : scenario === "stall"
              ? duplicates[1] > 0
                ? "古いリーダーが、次の更新が拒否されるまでの間に重複して書き込みました。リースは新しいリーダーを決めますが、古いリーダーを止めてはくれません。"
                : "A がリース失効前に戻ったので、切り替えも重複も起きませんでした。リースを長くすると誤った切り替えは減りますが、本当の障害の切り替えは遅くなります。"
              : gaps[1] < gaps[0]
                ? "固定コーディネーターは A が戻るまで止まりますが、リース方式は別のインスタンスが引き継ぎます。代わりに、リースが失効するまでの切り替え時間が必要です。リースを短くすると切り替えは速くなりますが、一時的な遅延でも交代しやすくなります。"
                : "A が早く戻ったので、固定コーディネーターのほうが短い停止で済みました。リース方式では、戻った A もリースが失効するまで取得できません。リースの有効期間が切り替え時間を決めます。";
        return `結果: 処理が止まったステップは、左 ${gaps[0]}、右 ${gaps[1]}。重複した実行は、左 ${duplicates[0]}、右 ${duplicates[1]}。${lesson}`;
      },
    },
    announce: step => `ステップ ${step} が完了しました。`,
  },
  en: {
    scenarioLabel: "Failure scenario",
    scenarios: {
      crash: ["Leader crash (left: fixed coordinator)", "Instance A crashes and restarts after a while. The left side always uses A as its coordinator."],
      uncoordinated: ["Leader crash (left: everyone runs)", "A crashes. The left side has no coordination, so all three instances run the same job."],
      stall: ["Leader stall (resumes after lease expiry)", "A stalls and stops responding, then resumes. A does not know its lease expired while it was stalled. The right side has nothing to stop its writes after it resumes."],
      guarded: ["Leader stall (checks its lease expiry)", "The same stall as above. On the right, A checks its own lease expiry before it writes."],
    },
    fields: { lease: "Lease duration (steps)", outage: "Steps the failure lasts" },
    purpose: "The same instance failure hits a setup without coordination and a setup that elects a leader with a lease (an exclusive lock). The job is work that should run exactly once per step, such as a scheduled batch.",
    settingsNote: renewEvery => `Demo assumptions: candidates try to acquire every step, and the leader renews every ${renewEvery} steps (about a third of the lease duration). If several try at once, A wins over B, then C.`,
    faultNone: "No failure",
    faultActive: scenario => `Failing: ${scenario}`,
    schedule: (start, end) => `A fails from step ${start} to step ${end}.`,
    lanes: {
      baseline: {
        fixed: ["Fixed coordinator (no leader election)", "A is hard-wired as the coordinator. When A stops, nobody takes over until it is back."],
        all: ["No coordination (everyone runs)", "Every instance runs the same job. Work rarely stops, but the same work is duplicated."],
      },
      election: ["Leader election (Blob lease)", "Only the instance holding the lease runs the job. When renewals stop, the lease expires and another instance acquires it."],
    },
    instance: name => `Instance ${name}`,
    health: { up: "Running", down: "Crashed", stalled: "Stalled" },
    roles: { leader: "Leader", candidate: "Candidate", stale: "Stale leader", coordinator: "Fixed coordinator", idle: "Standby", worker: "Runs the job", none: "—" },
    actions: {
      none: "No lease operation",
      acquired: "Acquired the lease",
      renewed: "Renewed the lease",
      refused: "Tried to acquire it, refused because another holds it",
      lost: "Renewal refused, stepped down as leader",
      stopped: "Saw its own lease had expired and stopped the job",
    },
    lease: { title: "Blob lease", none: "No holder", holder: name => `Holder: ${name}`, expires: step => `Expires at step ${step}`, expired: "Expired" },
    target: { title: "Job execution", none: "Run by: nobody", by: names => `Run by: ${names}`, states: { ok: "Exactly one runs it", duplicate: "Duplicated", stopped: "Work is stalled" } },
    instanceLine: (name, health, role, action, executed) =>
      `${name}: ${health}. Role: ${role}. ${action}. ${executed ? "Ran the job this step." : "Did not run the job this step."}`,
    metrics: ["Steps with work done", "Steps with no work", "Duplicate executions"],
    history: "Instances that ran the job at each step",
    historyNone: "Nothing has run yet.",
    historyCell: (step, executors) => `Step ${step}: ${executors}`,
    historyGap: "nobody",
    observation: "Observation",
    observations: {
      start: () => `Press Play or step once. Instance A fails at step ${faultStart}.`,
      elected: ({ scenario }) => `All three instances tried to acquire the lease at once. Only A succeeded and became the leader, and B and C were refused. ${scenario === "uncoordinated" ? "The left side has no coordination, so all three run the same job." : "The left side hard-wires A as its coordinator, so A alone runs the job there too."}`,
      steady: ({ holder }) => `${holder} runs the job and keeps renewing the lease. The other instances keep trying to acquire it and keep being refused.`,
      waiting: ({ scenario, expiresAt }) => `The leader is not responding, but the lease stays valid until step ${expiresAt}. The other instances are refused and cannot run the job until it expires. This gap is the failover time, and it depends on the lease duration. ${scenario === "uncoordinated" ? "On the left the remaining instances keep running, and the duplication continues." : scenario === "crash" ? "On the left nobody takes over until A is back." : "On the left the work stops until A resumes."}`,
      failover: ({ holder }) => `The lease expired, and ${holder} acquired a new lease and became the leader. Work has resumed.`,
      reacquired: ({ holder }) => `${holder} acquired the expired lease again and is the leader once more. It got there before any other instance, so leadership did not change hands.`,
      stale: () => "The resumed A does not know its lease expired while it was stalled, so it wrote as if it were still the leader. The new leader runs at the same time, so the job is duplicated (split brain). A stepped down only when its next renewal was refused. Lease expiry does not stop the old process.",
      stopped: () => "The resumed A checked its own lease expiry before writing, saw it had expired, and stopped without writing. Nothing was duplicated. Letting the resource reject stale leaders' writes would be safer still.",
      resumed: () => "A resumed before its lease expired. It is still the holder and could renew, so leadership does not change. A switch happens only when the lease expires. The work did stay stopped while A was away.",
      summary: ({ scenario, gaps, duplicates }) => {
        const lesson = scenario === "uncoordinated"
          ? "Without coordination the work never stops, but the same job keeps being duplicated. Leader election limits the work to one instance and still takes over on failure."
          : scenario === "guarded"
            ? "The stale leader checked its own lease expiry and stopped writing, so nothing was duplicated."
            : scenario === "stall"
              ? duplicates[1] > 0
                ? "The stale leader wrote a duplicate before its next renewal was refused. A lease picks a new leader but does not stop the old one."
                : "A returned before its lease expired, so there was neither a switch nor a duplicate. A longer lease makes false switches rarer but slows a real failover."
              : gaps[1] < gaps[0]
                ? "A fixed coordinator stays down until A is back, while the lease lets another instance take over. The price is the failover time until the lease expires. A shorter lease switches faster but also switches more easily on a brief delay."
                : "A came back quickly, so the fixed coordinator was down for less time. With the lease, even the returning A must wait for the lease to expire. The lease duration sets the failover time.";
        return `Result: steps with no work — left ${gaps[0]}, right ${gaps[1]}. Duplicate executions — left ${duplicates[0]}, right ${duplicates[1]}. ${lesson}`;
      },
    },
    announce: step => `Step ${step} complete.`,
  },
} satisfies Record<Language, LeaderCopy>;

export function observe(state: LeaderState): Observation {
  if (state.step === 0) return "start";
  return state.step >= state.endStep ? "summary" : state.election.note;
}

export function observationContext(state: LeaderState, config: LeaderConfig): Context {
  const { holder, expiresAt } = state.election.lease;
  return {
    scenario: config.scenario,
    holder: holder === null ? "" : instanceNames[holder],
    expiresAt,
    gaps: [state.baseline.gaps, state.election.gaps],
    duplicates: [state.baseline.duplicates, state.election.duplicates],
  };
}

export const baselineKind = (scenario: Scenario): BaselineKind => scenario === "uncoordinated" ? "all" : "fixed";
