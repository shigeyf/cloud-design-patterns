import type { Language } from "../../app/language";
import { burstInterval, firstBurst, recurringBurstStart } from "./model";
import type { QueueDepthSample, QueueScenario, QueueSettings, QueueState } from "./model";

export type QueueText = Record<
  "scenario" | "direct" | "buffered" | "directDescription" | "requests" | "worker" | "queue" | "full" |
  "thisStep" | "completed" | "rejected" | "waiting" | "timedOut" | "overloaded" | "totalCompleted" | "totalRejected" | "totalTimedOut" |
  "depth" | "oldest" | "stepWait" | "totalWait" | "noCompletions" | "waitDefinition" | "traceTitle" | "traceEmpty" |
  "observationTitle" | "purpose" | "overloadAssumption",
  string
> & {
  scenarios: Record<QueueScenario, string>;
  fields: Record<keyof QueueSettings, string>;
  observations: Record<"idle" | "zeroCapacity" | "overflow" | "growing" | "draining" | "drained" | "steady" | "keepsUp", string>;
  profile: Record<QueueScenario, (settings: QueueSettings) => string>;
  arrivals: (count: number, total: number) => string;
  generated: (count: number) => string;
  totalGenerated: (count: number) => string;
  processing: (rate: number) => string;
  rate: (rate: number) => string;
  workerLoad: (count: number, safe: number) => string;
  bufferedDescription: (capacity: number) => string;
  waitValue: (steps: number) => string;
  traceHelp: (capacity: number) => string;
  traceRange: (first: number, latest: number) => string;
  traceSample: (sample: QueueDepthSample) => string;
  summary: (state: QueueState, wait: string) => string;
};

const jaWaitFormat = new Intl.NumberFormat("ja", { maximumFractionDigits: 2 });
const enWaitFormat = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });

export const queueCopy = {
  ja: {
    scenario: "負荷シナリオ",
    purpose: "到着のペースと処理のペースを切り離します。たとえば画像の変換依頼が一斉に届いても、キューに預け、ワーカーには安全に処理できる件数だけを渡します。",
    overloadAssumption: "デモの仮定：ワーカーに安全上限を超える仕事が集中すると、CPU や接続の取り合いで完了件数は通常の上限の半分（切り捨て）に落ち、残りはタイムアウトします。実際のサービスの性能を示すものではありません。",
    scenarios: { burst: "一時的な急増", sustained: "継続過負荷" },
    fields: {
      normal: "平常時の到着件数",
      burst: "急増時の到着件数",
      sustained: "継続負荷時の到着件数",
      capacity: "キューの最大待ち件数",
      processing: "安全に処理できる件数（件／ステップ）",
    },
    profile: {
      burst: ({ normal, burst }) =>
        `通常は ${normal} 件。ステップ ${firstBurst}、${recurringBurstStart}、以降 ${burstInterval} ステップごとに、その回だけ ${burst} 件。`,
      sustained: ({ normal, sustained }) => `通常は ${normal} 件。ステップ ${firstBurst} から毎回 ${sustained} 件。`,
    },
    arrivals: (count, total) => `各方式に ${count} 件到着（累計 ${total} 件）`,
    processing: rate => `ワーカーが安全に処理できるのは左右とも ${rate} 件／ステップ。`,
    direct: "キューなし",
    buffered: "キューあり",
    directDescription: "入口に流量制御がなく、到着した全件がワーカーに届きます。",
    bufferedDescription: capacity => `ワーカーには安全なペースで渡します。最大 ${capacity} 件が待機し、それを超えた新規分は入口で拒否します。`,
    requests: "リクエスト",
    generated: count => `発生 ${count} 件`,
    totalGenerated: count => `累計 ${count} 件`,
    worker: "ワーカー",
    queue: "待ち行列",
    full: "満杯",
    rate: rate => `${rate} 件／回`,
    workerLoad: (count, safe) => `ワーカーに ${count} 件到達（安全上限 ${safe} 件）`,
    thisStep: "このステップ",
    completed: "完了",
    rejected: "拒否",
    timedOut: "タイムアウト",
    overloaded: "過負荷",
    waiting: "待機",
    totalCompleted: "完了累計",
    totalRejected: "拒否累計",
    totalTimedOut: "タイムアウト累計",
    depth: "現在の待ち件数",
    oldest: "最古の待機時間",
    stepWait: "完了までの平均待ち（今回）",
    totalWait: "完了までの平均待ち（全期間）",
    noCompletions: "完了なし",
    waitValue: steps => `${jaWaitFormat.format(steps)} ステップ`,
    waitDefinition: "キューありの平均待ちは完了分だけが対象です。同じステップで完了すれば 0 です。「—」は対象なしを示します。",
    traceTitle: "キューあり：待ち件数の推移",
    traceHelp: capacity => `各ステップ終了時の待ち件数（上限 ${capacity} 件）。`,
    traceRange: (first, latest) => first === latest ? `ステップ ${latest}` : `ステップ ${first}〜${latest}`,
    traceSample: ({ step, depth }) => `ステップ ${step}：${depth} 件待機`,
    traceEmpty: "1 ステップ進めると記録が始まります。",
    observationTitle: "ここに注目",
    observations: {
      idle: "「再生」か「1ステップ」から始めてください。急増時にワーカーへ何件届くかと、処理できなかった分がタイムアウトするのか、キューで待てるのかを比べます。",
      zeroCapacity: "待機枠が 0 件なので負荷は平準化できません。右は安全上限を超えた分を入口で拒否し、左は全件がワーカーに届いて過負荷になります。",
      overflow: "キュー側も満杯になり、新規分を入口で拒否しました。ワーカーへの負荷は安全上限内ですが、キューを増やしても持続的な処理能力は増えません。",
      growing: "急増分は左のワーカーに集中し、過負荷で完了件数が落ちました。右は余った仕事をキューで待たせて、ワーカーの処理ペースを維持します。",
      draining: "到着件数が処理能力を下回り、到着した数より多く処理できたので、待ち件数が減りました。",
      drained: "待ち行列が空に戻りました。キューは処理を速めず、複数ステップに分けて負荷を吸収しました。",
      steady: "到着件数と処理能力が同じなので、待ち件数は減りません。",
      keepsUp: "このステップは両方式とも新しいリクエストを待たせずに処理できました。",
    },
    summary: ({ arrivals, direct, buffered }, wait) =>
      `各方式に ${arrivals} 件到着。キューなしは ${direct.dispatched} 件がワーカーに到達し、${direct.completed} 件完了、${direct.timedOut} 件タイムアウト。` +
      `キューありは ${buffered.completed} 件完了、${buffered.rejected} 件拒否、${buffered.waiting.length} 件待機。完了までの平均待ち：${wait}。`,
  },
  en: {
    scenario: "Load scenario",
    purpose: "Decouple arrivals from processing. For example, when image conversion requests arrive all at once, store them in a queue and give the worker only what it can safely handle.",
    overloadAssumption: "Demo assumption: above the safe worker limit, contention for CPU or connections cuts completions to half the normal limit (rounded down), and the rest time out. This is not a measurement of any Azure service.",
    scenarios: { burst: "Temporary burst", sustained: "Sustained overload" },
    fields: {
      normal: "Normal arrivals per step",
      burst: "Burst arrivals per step",
      sustained: "Sustained arrivals per step",
      capacity: "Maximum waiting requests",
      processing: "Safe worker limit (requests per step)",
    },
    profile: {
      burst: ({ normal, burst }) =>
        `${normal} arrivals per step normally; ${burst} at steps ${firstBurst}, ${recurringBurstStart}, and every ${burstInterval} steps thereafter.`,
      sustained: ({ normal, sustained }) => `${normal} arrivals per step initially; ${sustained} per step from step ${firstBurst} onward.`,
    },
    arrivals: (count, total) => `Arrivals per lane: ${count} (${total} total)`,
    processing: rate => `Each worker can safely process ${rate} requests per step.`,
    direct: "No queue",
    buffered: "With queue",
    directDescription: "There is no admission control: all arrivals reach the worker.",
    bufferedDescription: capacity => `Work reaches the worker at a safe rate. Up to ${capacity} requests can wait; overflow is rejected at intake.`,
    requests: "Requests",
    generated: count => `Generated: ${count}`,
    totalGenerated: count => `Total: ${count}`,
    worker: "Worker",
    queue: "Queue",
    full: "Full",
    rate: rate => `${rate} / step`,
    workerLoad: (count, safe) => `${count} reached the worker (safe limit: ${safe})`,
    thisStep: "This step",
    completed: "Completed",
    rejected: "Rejected",
    timedOut: "Timed out",
    overloaded: "Overloaded",
    waiting: "Waiting",
    totalCompleted: "Total completed",
    totalRejected: "Total rejected",
    totalTimedOut: "Total timed out",
    depth: "Currently waiting",
    oldest: "Oldest pending age",
    stepWait: "Mean wait · this step",
    totalWait: "Mean wait · all steps",
    noCompletions: "No completions",
    waitValue: steps => {
      const value = enWaitFormat.format(steps);
      return `${value} ${value === "1" ? "step" : "steps"}`;
    },
    waitDefinition: "Queue wait is measured only for completed requests (0 if they finish in the arrival step). A dash means there is no value to report.",
    traceTitle: "With queue: depth over time",
    traceHelp: capacity => `Requests waiting at the end of each step (capacity: ${capacity}).`,
    traceRange: (first, latest) => first === latest ? `Step ${latest}` : `Steps ${first}–${latest}`,
    traceSample: ({ step, depth }) => `Step ${step}: ${depth} waiting`,
    traceEmpty: "Advance one step to start the trace.",
    observationTitle: "What to watch",
    observations: {
      idle: "Select Play or Next step, then compare how many requests reach the worker during a spike and whether the rest time out or wait in the queue.",
      zeroCapacity: "Without waiting slots, the right lane cannot smooth the burst: it rejects excess work at intake. On the left, all arrivals reach and overload the worker.",
      overflow: "The queue is full, so new work is rejected at intake. Worker load stays within the safe limit, but a larger queue would not increase sustained throughput.",
      growing: "The left worker took the full spike and completed less work under contention. The right lane keeps excess work in the queue and sustains the worker's processing rate.",
      draining: "Arrivals fell below processing capacity. The worker completed more requests than arrived, so the backlog shrank.",
      drained: "The backlog is empty again. The queue spread the load over several steps without making the worker faster.",
      steady: "Arrivals matched processing capacity, so the backlog stayed the same size.",
      keepsUp: "Both lanes processed new arrivals in the same step without making them wait.",
    },
    summary: ({ arrivals, direct, buffered }, wait) =>
      `Arrivals per lane: ${arrivals}. No queue: ${direct.dispatched} reached the worker, ${direct.completed} completed, ${direct.timedOut} timed out. ` +
      `With queue: ${buffered.completed} completed, ${buffered.rejected} rejected, ${buffered.waiting.length} waiting. Mean wait this step: ${wait}.`,
  },
} satisfies Record<Language, QueueText>;
