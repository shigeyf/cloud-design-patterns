import type { Language } from "../../app/language";
import { burstInterval, firstBurst, recurringBurstStart } from "./model";
import type { QueueDepthSample, QueueScenario, QueueSettings, QueueState } from "./model";

export type QueueText = Record<
  "scenario" | "direct" | "buffered" | "directDescription" | "requests" | "arriving" | "worker" | "queue" | "full" |
  "thisStep" | "completed" | "rejected" | "waiting" | "totalCompleted" | "totalRejected" | "depth" | "oldest" |
  "stepWait" | "totalWait" | "noCompletions" | "waitDefinition" | "traceTitle" | "traceEmpty" | "observationTitle",
  string
> & {
  scenarios: Record<QueueScenario, string>;
  fields: Record<keyof QueueSettings, string>;
  observations: Record<"idle" | "zeroCapacity" | "overflow" | "growing" | "draining" | "drained" | "steady" | "keepsUp", string>;
  profile: Record<QueueScenario, (settings: QueueSettings) => string>;
  arrivals: (count: number, total: number) => string;
  processing: (rate: number) => string;
  rate: (rate: number) => string;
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
    scenarios: { burst: "一時的な急増", sustained: "継続過負荷" },
    fields: {
      normal: "平常時の到着件数",
      burst: "急増時の到着件数",
      sustained: "継続負荷時の到着件数",
      capacity: "キューの最大待ち件数",
      processing: "処理能力（件／ステップ）",
    },
    profile: {
      burst: ({ normal, burst }) =>
        `通常は ${normal} 件。ステップ ${firstBurst}、${recurringBurstStart}、以降 ${burstInterval} ステップごとに、その回だけ ${burst} 件。`,
      sustained: ({ normal, sustained }) => `通常は ${normal} 件。ステップ ${firstBurst} から毎回 ${sustained} 件。`,
    },
    arrivals: (count, total) => `各方式に ${count} 件到着（累計 ${total} 件）`,
    processing: rate => `処理能力は各 ${rate} 件／ステップ。`,
    direct: "キューなし",
    buffered: "キューあり",
    directDescription: "そのステップで処理できない分は拒否。",
    bufferedDescription: capacity => `到着順に処理し、最大 ${capacity} 件が待機。上限を超えた新規分は拒否。`,
    requests: "リクエスト",
    arriving: "到着",
    worker: "ワーカー",
    queue: "待ち行列",
    full: "満杯",
    rate: rate => `${rate} 件／回`,
    thisStep: "このステップ",
    completed: "完了",
    rejected: "拒否",
    waiting: "待機",
    totalCompleted: "完了累計",
    totalRejected: "拒否累計",
    depth: "現在の待ち件数",
    oldest: "最古の待機時間",
    stepWait: "完了までの平均待ち（今回）",
    totalWait: "完了までの平均待ち（全期間）",
    noCompletions: "完了なし",
    waitValue: steps => `${jaWaitFormat.format(steps)} ステップ`,
    waitDefinition: "到着から完了までの待ち時間を仮想ステップ数で示します。同じステップで完了すれば 0 です。平均に待機中・拒否分は含めません。「—」は対象なしを示します。",
    traceTitle: "キューあり：待ち件数の推移",
    traceHelp: capacity => `各ステップ終了時の待ち件数（上限 ${capacity} 件）。`,
    traceRange: (first, latest) => first === latest ? `ステップ ${latest}` : `ステップ ${first}〜${latest}`,
    traceSample: ({ step, depth }) => `ステップ ${step}：${depth} 件待機`,
    traceEmpty: "1 ステップ進めると記録が始まります。",
    observationTitle: "ここに注目",
    observations: {
      idle: "「再生」か「1ステップ」から始めてください。一時的な急増では、拒否の代わりに待った分を後から処理できます。継続過負荷では、待ちが積み上がり、キューが満杯になると新規分も拒否されます。",
      zeroCapacity: "待機枠が 0 件なので、左右とも処理しきれない分を拒否しました。",
      overflow: "処理枠と待機枠を使い切り、キューありでも新規分を拒否しました。待機枠を増やしても、処理能力は増えません。",
      growing: "キューなしでは処理しきれない分を拒否しました。キューありでは後で処理するために待ち行列に入れたので、待ち件数が増えました。",
      draining: "到着件数が処理能力を下回り、到着した数より多く処理できたので、待ち件数が減りました。",
      drained: "待ち行列が空に戻りました。キューは処理を速めず、複数ステップに分けて負荷を吸収しました。",
      steady: "到着件数と処理能力が同じなので、待ち件数は減りません。",
      keepsUp: "このステップは両方式とも新しいリクエストを待たせずに処理できました。",
    },
    summary: ({ arrivals, direct, buffered }, wait) =>
      `各方式に ${arrivals} 件到着。キューなしは ${direct.completed} 件完了、${direct.rejected} 件拒否。` +
      `キューありは ${buffered.completed} 件完了、${buffered.rejected} 件拒否、${buffered.waiting.length} 件待機。完了までの平均待ち：${wait}。`,
  },
  en: {
    scenario: "Load scenario",
    scenarios: { burst: "Temporary burst", sustained: "Sustained overload" },
    fields: {
      normal: "Normal arrivals per step",
      burst: "Burst arrivals per step",
      sustained: "Sustained arrivals per step",
      capacity: "Maximum waiting requests",
      processing: "Processing capacity (requests per step)",
    },
    profile: {
      burst: ({ normal, burst }) =>
        `${normal} arrivals per step normally; ${burst} at steps ${firstBurst}, ${recurringBurstStart}, and every ${burstInterval} steps thereafter.`,
      sustained: ({ normal, sustained }) => `${normal} arrivals per step initially; ${sustained} per step from step ${firstBurst} onward.`,
    },
    arrivals: (count, total) => `Arrivals per lane: ${count} (${total} total)`,
    processing: rate => `Each lane can process ${rate} per step.`,
    direct: "No queue",
    buffered: "With queue",
    directDescription: "Requests that cannot finish in the arrival step are rejected.",
    bufferedDescription: capacity => `Requests are processed in arrival order. Up to ${capacity} can wait; overflow is rejected.`,
    requests: "Requests",
    arriving: "Arriving",
    worker: "Worker",
    queue: "Queue",
    full: "Full",
    rate: rate => `${rate} / step`,
    thisStep: "This step",
    completed: "Completed",
    rejected: "Rejected",
    waiting: "Waiting",
    totalCompleted: "Total completed",
    totalRejected: "Total rejected",
    depth: "Currently waiting",
    oldest: "Oldest pending age",
    stepWait: "Mean wait · this step",
    totalWait: "Mean wait · all steps",
    noCompletions: "No completions",
    waitValue: steps => {
      const value = enWaitFormat.format(steps);
      return `${value} ${value === "1" ? "step" : "steps"}`;
    },
    waitDefinition: "For completed requests, wait is measured in simulation steps from arrival to completion (0 if completed in the arrival step). Averages exclude pending and rejected requests. A dash means there is no value to report.",
    traceTitle: "With queue: depth over time",
    traceHelp: capacity => `Requests waiting at the end of each step (capacity: ${capacity}).`,
    traceRange: (first, latest) => first === latest ? `Step ${latest}` : `Steps ${first}–${latest}`,
    traceSample: ({ step, depth }) => `Step ${step}: ${depth} waiting`,
    traceEmpty: "Advance one step to start the trace.",
    observationTitle: "What to watch",
    observations: {
      idle: "Select Play or Next step to begin. During a burst, the queue can replace some rejections with waits and finish those requests later. Under sustained overload, the backlog grows until the queue fills and starts rejecting new requests.",
      zeroCapacity: "With no waiting slots, both lanes reject any work above their processing limit.",
      overflow: "The processing and queue slots were all used, so even the queue rejected new requests. A larger queue would not increase processing capacity.",
      growing: "The lane without a queue rejected excess requests. The queue kept them for later, so its backlog grew.",
      draining: "Arrivals fell below processing capacity. The worker completed more requests than arrived, so the backlog shrank.",
      drained: "The backlog is empty again. The queue spread the load over several steps without making the worker faster.",
      steady: "Arrivals matched processing capacity, so the backlog stayed the same size.",
      keepsUp: "Both lanes processed new arrivals in the same step without making them wait.",
    },
    summary: ({ arrivals, direct, buffered }, wait) =>
      `Arrivals per lane: ${arrivals}. No queue: ${direct.completed} completed, ${direct.rejected} rejected. ` +
      `With queue: ${buffered.completed} completed, ${buffered.rejected} rejected, ${buffered.waiting.length} waiting. Mean wait this step: ${wait}.`,
  },
} satisfies Record<Language, QueueText>;
