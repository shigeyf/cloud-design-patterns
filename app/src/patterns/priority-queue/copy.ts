import type { Language } from "../../app/language";
import { backlogSize, countByPriority, surgeLength, urgentArrivalStep } from "./model";
import type { Priority, PriorityLane, PriorityScenario, PrioritySettings } from "./model";

export type Facts = {
  highFifo: number;
  highPrioritized: number;
  lowFifo: number;
  lowPrioritized: number;
  aging: number;
};

export type ObservationKey = "idle" | "backlogWaiting" | "backlog" | "surge" | "aging";

type Counts = Readonly<Record<Priority, number>>;

export type PriorityText = Record<
  "purpose" | "scenario" | "unitNote" | "fifoTitle" | "priorityTitle" | "fifoDescription" | "priorityDescription" |
  "producer" | "worker" | "fifoQueue" | "observationTitle" | "legendArrived" | "legendServed" |
  "priorityColumn" | "queuedColumn" | "doneColumn" | "averageColumn" | "longestColumn" | "noAverage",
  string
> & {
  classes: Record<Priority, string>;
  scenarios: Record<PriorityScenario, string>;
  fields: Record<keyof PrioritySettings, string>;
  observations: Record<ObservationKey, (facts: Facts) => string>;
  profile: Record<PriorityScenario, (settings: PrioritySettings) => string>;
  arrivals: (counts: Counts) => string;
  waiting: (count: number) => string;
  starving: (steps: number) => string;
  workerCaption: (served: number) => string;
  moreCells: (count: number) => string;
  tableCaption: (title: string) => string;
  laneStatus: (lane: PriorityLane, step: number) => string;
  summary: (step: number, facts: Facts) => string;
};

type Phrases = {
  none: string;
  served: (list: string) => string;
  waiting: (count: number) => string;
  joiner: string;
  classes: Record<Priority, string>;
  count: (priority: Priority, count: number) => string;
};

function list(phrases: Phrases, counts: Counts) {
  return (["high", "normal", "low"] as const)
    .filter(priority => counts[priority] > 0)
    .map(priority => phrases.count(priority, counts[priority]))
    .join(phrases.joiner);
}

function laneStatus(phrases: Phrases, lane: PriorityLane) {
  const served = lane.served.length > 0 ? phrases.served(list(phrases, countByPriority(lane.served))) : phrases.none;
  return `${served}${phrases.waiting(lane.waiting.length)}`;
}

const jaPhrases: Phrases = {
  none: "処理した作業はありません。",
  served: counts => `処理した作業：${counts}。`,
  waiting: count => `待ち：${count} 件。`,
  joiner: "・",
  classes: { high: "高", normal: "通常", low: "低" },
  count: (priority, count) => `${jaPhrases.classes[priority]} ${count} 件`,
};

const enPhrases: Phrases = {
  none: "No work was processed.",
  served: counts => `Processed: ${counts}. `,
  waiting: count => `Waiting: ${count}.`,
  joiner: ", ",
  classes: { high: "high", normal: "normal", low: "low" },
  count: (priority, count) => `${count} ${enPhrases.classes[priority]}`,
};

export const priorityCopy = {
  ja: {
    purpose: "緊急の作業を、先に並んでいた作業の後ろで待たせず先に処理します。同じ到着を左は到着順、右は優先度順で処理します。",
    scenario: "シナリオ",
    unitNote: "ワーカー数・待ち時間は仮想の単位とステップで、Azure の実測値や制限値ではありません。",
    fifoTitle: "優先キューなし：到着順に処理",
    priorityTitle: "優先キューあり：優先度順に処理",
    fifoDescription: "1 つのキューに到着順で並び、前の作業が終わるまで待ちます。緊急の作業も例外ではありません。",
    priorityDescription: "優先度ごとのキューに分け、ワーカーは空きができるたびに最も高いキューから取り出します。",
    producer: "送信側",
    worker: "ワーカー",
    fifoQueue: "到着順キュー",
    observationTitle: "ここに注目",
    legendArrived: "到着",
    legendServed: "処理",
    priorityColumn: "優先度",
    queuedColumn: "待ち",
    doneColumn: "完了",
    averageColumn: "平均待ち",
    longestColumn: "最長待ち",
    noAverage: "—",
    classes: { high: "高", normal: "通常", low: "低" },
    scenarios: {
      backlog: "バックログの後ろに緊急の作業",
      surge: "高優先度が続き、低優先度が後回し",
      aging: "待ちが長い作業を引き上げる",
    },
    fields: {
      workers: "ワーカーの処理数（件／ステップ）",
      urgent: "高優先度の到着数（件）",
      aging: "引き上げまでの待ち（ステップ、引き上げシナリオで使用）",
    },
    profile: {
      backlog: ({ workers, urgent }) => `ステップ 1 に低・通常の作業 ${backlogSize} 件がたまり、ステップ ${urgentArrivalStep} に高優先度が ${urgent} 件届きます。ワーカーは毎ステップ ${workers} 件を処理します。`,
      surge: ({ workers, urgent }) => `ステップ 1〜${surgeLength} に毎ステップ、高優先度 ${urgent} 件・通常 1 件・低 1 件が届きます。ワーカーは毎ステップ ${workers} 件を処理します。`,
      aging: ({ workers, urgent, aging }) => `到着は前のシナリオと同じ（毎ステップ 高 ${urgent}・通常 1・低 1、ステップ 1〜${surgeLength}）。右では ${aging} ステップ待った作業を高優先度と同じ扱いにします。ワーカーは毎ステップ ${workers} 件を処理します。`,
    },
    observations: {
      idle: () => "「1ステップ」を押すと、同じ作業が左右に届きます。緊急の作業が待たされるか、先に処理されるかを見比べます。",
      backlogWaiting: () => `低・通常の作業が ${backlogSize} 件たまりました。次のステップで高優先度が届きます。`,
      backlog: ({ highFifo, highPrioritized }) => `高優先度の最長待ちは、左（到着順）が ${highFifo} ステップ、右（優先度順）が ${highPrioritized} ステップです。左は先に並んだ作業の後ろで待ち、右は空いたワーカーが高優先度から取り出します。`,
      surge: ({ highFifo, highPrioritized, lowFifo, lowPrioritized }) => `高優先度の最長待ちは左 ${highFifo}・右 ${highPrioritized} ステップ。代わりに低優先度の最長待ちは左 ${lowFifo}・右 ${lowPrioritized} ステップです。高優先度が続く間、右では低優先度が後回しのまま（飢餓）になります。`,
      aging: ({ highFifo, highPrioritized, lowFifo, lowPrioritized, aging }) => `${aging} ステップ待った作業は高優先度と同じ扱いになります。低優先度の最長待ちは左 ${lowFifo}・右 ${lowPrioritized} ステップで、右も引き上げの基準付近で頭打ちになります。代わりに高優先度の最長待ちは左 ${highFifo}・右 ${highPrioritized} ステップで、右の優位が縮みます。`,
    },
    arrivals: counts => `このステップの到着：${list(jaPhrases, counts) || "なし"}`,
    waiting: count => `待ち ${count}`,
    starving: steps => `最長 ${steps} ステップ待ち`,
    workerCaption: served => `処理 ${served}`,
    moreCells: count => `+${count}`,
    tableCaption: title => `${title}：優先度ごとの待ち時間（ステップ）`,
    laneStatus: (lane, step) => step === 0 ? "まだ作業は届いていません。" : laneStatus(jaPhrases, lane),
    summary: (step, { highFifo, highPrioritized, lowFifo, lowPrioritized }) => step === 0
      ? "まだ作業は届いていません。"
      : `高優先度の最長待ちは左 ${highFifo}、右 ${highPrioritized} ステップ。低優先度の最長待ちは左 ${lowFifo}、右 ${lowPrioritized} ステップ。`,
  },
  en: {
    purpose: "Urgent work is processed ahead of the work that arrived before it. The same arrivals go through arrival order on the left and priority order on the right.",
    scenario: "Scenario",
    unitNote: "Worker counts and waits are virtual units and steps, not measured values or limits of Azure.",
    fifoTitle: "Without priority queue: arrival order",
    priorityTitle: "With priority queue: priority order",
    fifoDescription: "Everything waits in one queue in arrival order, and urgent work has to wait for the work ahead of it.",
    priorityDescription: "Work is split into queues by priority, and each free worker takes from the highest non-empty queue.",
    producer: "Producer",
    worker: "Workers",
    fifoQueue: "Arrival-order queue",
    observationTitle: "What to watch",
    legendArrived: "Arrived",
    legendServed: "Processed",
    priorityColumn: "Priority",
    queuedColumn: "Queued",
    doneColumn: "Done",
    averageColumn: "Avg wait",
    longestColumn: "Longest wait",
    noAverage: "—",
    classes: { high: "High", normal: "Normal", low: "Low" },
    scenarios: {
      backlog: "Urgent work behind a backlog",
      surge: "Sustained high priority starves low",
      aging: "Promote work that waited too long",
    },
    fields: {
      workers: "Items a worker pool handles per step",
      urgent: "High-priority arrivals (items)",
      aging: "Steps before promotion (used by the promotion scenario)",
    },
    profile: {
      backlog: ({ workers, urgent }) => `A backlog of ${backlogSize} low and normal items builds up at step 1, then ${urgent} high-priority items arrive at step ${urgentArrivalStep}. The workers handle ${workers} items per step.`,
      surge: ({ workers, urgent }) => `In steps 1–${surgeLength}, each step brings ${urgent} high, 1 normal, and 1 low item. The workers handle ${workers} items per step.`,
      aging: ({ workers, urgent, aging }) => `Same arrivals as the previous scenario (${urgent} high, 1 normal, 1 low per step, steps 1–${surgeLength}). On the right, work that waited ${aging} steps is treated like high priority. The workers handle ${workers} items per step.`,
    },
    observations: {
      idle: () => "Press Next step to send the same work to both sides. Compare whether urgent work waits or goes first.",
      backlogWaiting: () => `A backlog of ${backlogSize} low and normal items has built up. High-priority work arrives next step.`,
      backlog: ({ highFifo, highPrioritized }) => `The longest high-priority wait is ${highFifo} steps on the left (arrival order) and ${highPrioritized} on the right (priority order). The left waits behind earlier work; the right takes high priority first whenever a worker is free.`,
      surge: ({ highFifo, highPrioritized, lowFifo, lowPrioritized }) => `The longest high-priority wait is ${highFifo} on the left and ${highPrioritized} on the right. The cost shows in low priority: its longest wait is ${lowFifo} on the left and ${lowPrioritized} on the right. While high priority keeps arriving, the right side keeps postponing low priority (starvation).`,
      aging: ({ highFifo, highPrioritized, lowFifo, lowPrioritized, aging }) => `Work that waited ${aging} steps is treated like high priority. The longest low-priority wait is ${lowFifo} on the left and ${lowPrioritized} on the right, and the right side levels off near the promotion threshold. In exchange, the longest high-priority wait is ${highFifo} on the left and ${highPrioritized} on the right, and the right side's advantage shrinks.`,
    },
    arrivals: counts => `Arrivals this step: ${list(enPhrases, counts) || "none"}`,
    waiting: count => `${count} waiting`,
    starving: steps => `longest ${steps} steps`,
    workerCaption: served => `${served} done`,
    moreCells: count => `+${count}`,
    tableCaption: title => `${title}: wait per priority (steps)`,
    laneStatus: (lane, step) => step === 0 ? "No work has arrived yet." : laneStatus(enPhrases, lane),
    summary: (step, { highFifo, highPrioritized, lowFifo, lowPrioritized }) => step === 0
      ? "No work has arrived yet."
      : `Longest high-priority wait: ${highFifo} steps on the left, ${highPrioritized} on the right. Longest low-priority wait: ${lowFifo} on the left, ${lowPrioritized} on the right.`,
  },
} satisfies Record<Language, PriorityText>;
