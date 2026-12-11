import type { Language } from "../../app/language";
import { averageUtilization, lastSpikeStep, spikeStart } from "./model";
import type { ConsolidationConfig, ConsolidationState, Placement, Scenario } from "./model";

export type Observation = "start" | "calm" | "absorbed" | "overloaded" | "noisy" | "contained" | "done";

export type ConsolidationCopy = {
  scenarioLabel: string;
  scenarios: Record<Scenario, readonly [name: string, description: string]>;
  fields: Record<"tasks" | "capacity" | "spike", string>;
  purpose: string;
  calm: string;
  spiking: (tasks: string) => string;
  schedule: (start: number, end: number) => string;
  lanes: Record<Placement, readonly [title: string, description: string]>;
  task: (number: number) => string;
  host: (placement: Placement, number: number) => string;
  taskLine: (name: string, host: string, demand: number, served: number, spiking: boolean) => string;
  load: (percent: number) => string;
  unservedCaption: (units: number) => string;
  metrics: readonly [hosts: string, utilization: string, unserved: string];
  history: string;
  historyNone: string;
  historyCell: (step: number, unserved: number) => string;
  observation: string;
  observations: Record<Observation, (state: ConsolidationState) => string>;
  announce: (step: number) => string;
};

const summary = {
  ja: (state: ConsolidationState) =>
    `完了しました。専用ホスト: ホスト ${state.separate.hosts} 台・平均使用率 ${averageUtilization(state.separate)}%・未処理 ${state.separate.unserved}。統合: ホスト ${state.shared.hosts} 台・平均使用率 ${averageUtilization(state.shared)}%・未処理 ${state.shared.unserved}。`,
  en: (state: ConsolidationState) =>
    `Done. Dedicated hosts: ${state.separate.hosts} hosts, average utilization ${averageUtilization(state.separate)}%, unserved ${state.separate.unserved}. Consolidated: ${state.shared.hosts} host, average utilization ${averageUtilization(state.shared)}%, unserved ${state.shared.unserved}.`,
};

export const consolidationCopy = {
  ja: {
    scenarioLabel: "負荷のシナリオ",
    scenarios: {
      staggered: ["ピークがずれる", "タスクが順番に 2 ステップずつスパイクします。ピークが重ならないので、共有ホストの容量に収まります。"],
      simultaneous: ["ピークが重なる", "すべてのタスクが同じ 2 ステップでスパイクします。合計の需要が共有ホストの容量を超えます。"],
      hot: ["1 つのタスクが暴走する", "タスク 1 だけが 4 ステップの間、設定したスパイクの 2 倍の需要を受けます。共有ホストでは、他のタスクの処理能力も奪います。"],
      hotLimited: ["暴走するタスクに取り分の上限を設ける", "同じ暴走を、タスクごとに公平な取り分を保証した共有ホストで受けます。バルクヘッドの考え方で、影響を暴走したタスクに閉じ込めます。"],
    },
    fields: { tasks: "タスク数", capacity: "1 ホストの容量（単位）", spike: "スパイクの大きさ（単位）" },
    purpose: "同じ負荷を、タスクごとに専用ホストを置く構成と、1 つの共有ホストへ統合した構成に与えます。1 ステップは 1 回の計測周期です。各タスクの通常の需要は 10 単位で、スパイク中は設定した大きさが上乗せされます。単位は相対的な仮想値で、ホスト数がコストの目安です。",
    calm: "スパイクなし（通常の需要のみ）",
    spiking: tasks => `スパイク中: ${tasks}`,
    schedule: (start, end) => `ステップ ${start} から ${end} までスパイクが発生します。`,
    lanes: {
      separate: ["専用ホスト（統合なし）", "タスクごとに 1 台のホストを割り当てます。通常時はほとんどの容量が余り、ホストの数だけコストと管理対象が増えます。"],
      shared: ["1 つの共有ホストへ統合", "すべてのタスクが同じホストの容量を分け合います。使用率は上がり、ホストは 1 台で済みますが、タスク同士が互いに影響します。"],
    },
    task: number => `タスク ${number}`,
    host: (placement, number) => placement === "separate" ? `ホスト ${number}` : "共有ホスト",
    taskLine: (name, host, demand, served, spiking) =>
      `${name}（${host}）: ${spiking ? "スパイク中、" : ""}需要 ${demand} に対して処理 ${served}。${served < demand ? `不足 ${demand - served}。` : "需要を満たしています。"}`,
    load: percent => `使用率 ${percent}%`,
    unservedCaption: units => `未処理 ${units}`,
    metrics: ["ホスト数（相対コスト）", "平均使用率", "未処理の需要（累計）"],
    history: "ステップごとの未処理の需要",
    historyNone: "まだ負荷は流れていません。",
    historyCell: (step, unserved) => `ステップ ${step}: 未処理 ${unserved}`,
    observation: "観察",
    observations: {
      start: () => "再生するか 1 ステップ進めてください。ステップ 2 でスパイクが始まります。",
      calm: () => "通常時は各タスクの需要が小さく、専用ホストの大半は遊んでいます。共有ホストは同じ処理を 1 台でこなし、使用率が高くなります。",
      absorbed: () => "スパイク中のタスクがあっても、ほかのタスクの需要が小さいので、合計は共有ホストの容量に収まります。専用ホストを並べるより少ないホストで、同じ処理をこなしています。",
      overloaded: () => "合計の需要が共有ホストの容量を超え、取り分を奪い合うため、すべてのタスクが需要を満たせません。専用ホストでは、不足は自分のホストの容量を超えたタスクだけに限られます。ピークが重なるタスクは、同じホストに統合する候補になりません。",
      noisy: () => "タスク 1 の暴走が共有ホストの容量を使い切り、ほかのタスクも需要を満たせません（騒がしい隣人）。専用ホストなら、影響はタスク 1 自身に閉じます。",
      contained: () => "取り分の上限があるため、暴走したタスク 1 だけが不足し、ほかのタスクは需要どおりに処理されます。ただしタスク 1 は、ほかのタスクの分を除いた残りしか使えません。",
      done: summary.ja,
    },
    announce: step => `ステップ ${step} の計測が完了しました。`,
  },
  en: {
    scenarioLabel: "Load scenario",
    scenarios: {
      staggered: ["Peaks at different times", "The tasks spike one after another for 2 steps each. The peaks never overlap, so the shared host has room."],
      simultaneous: ["Peaks overlap", "Every task spikes during the same 2 steps. The combined demand exceeds the capacity of the shared host."],
      hot: ["One task runs hot", "Only task 1 receives twice the configured spike for 4 steps. On the shared host it takes capacity away from the other tasks as well."],
      hotLimited: ["Cap each task's share of the shared host", "The same runaway task hits a shared host that guarantees each task a fair share. As in the bulkhead idea, the damage stays with the runaway task."],
    },
    fields: { tasks: "Number of tasks", capacity: "Capacity of one host (units)", spike: "Spike size (units)" },
    purpose: "The same load hits a setup with a dedicated host per task and a setup consolidated onto one shared host. One step is one measurement interval. Each task's normal demand is 10 units, and a spike adds the configured size. Units are relative, virtual values, and the number of hosts stands in for cost.",
    calm: "No spike (normal demand only)",
    spiking: tasks => `Spiking: ${tasks}`,
    schedule: (start, end) => `Spikes occur from step ${start} to step ${end}.`,
    lanes: {
      separate: ["Dedicated hosts (no consolidation)", "Each task gets its own host. Most of the capacity sits idle in normal operation, and every host adds cost and something to manage."],
      shared: ["Consolidated onto one shared host", "All tasks share the capacity of one host. Utilization goes up and only one host is needed, but the tasks affect each other."],
    },
    task: number => `Task ${number}`,
    host: (placement, number) => placement === "separate" ? `Host ${number}` : "Shared host",
    taskLine: (name, host, demand, served, spiking) =>
      `${name} (${host}): ${spiking ? "spiking, " : ""}served ${served} of ${demand} demanded. ${served < demand ? `Short by ${demand - served}.` : "Demand met."}`,
    load: percent => `Utilization ${percent}%`,
    unservedCaption: units => `Unserved ${units}`,
    metrics: ["Hosts (relative cost)", "Average utilization", "Unserved demand (total)"],
    history: "Unserved demand per step",
    historyNone: "No load yet.",
    historyCell: (step, unserved) => `Step ${step}: ${unserved} unserved`,
    observation: "Observation",
    observations: {
      start: () => "Press Play or step once. The spikes start at step 2.",
      calm: () => "In normal operation each task's demand is small and most of every dedicated host sits idle. One shared host handles the same work at a much higher utilization.",
      absorbed: () => "Even with a task spiking, the others demand little, so the total fits within the shared host's capacity. The same work gets done with fewer hosts.",
      overloaded: () => "The combined demand exceeds the shared host's capacity and the tasks compete for it, so none of them gets what it demands. With dedicated hosts, only a task that exceeds its own host is short. Tasks whose peaks overlap are poor candidates for sharing a host.",
      noisy: () => "Task 1's runaway demand uses up the shared host's capacity, so the other tasks fall short as well (a noisy neighbor). On a dedicated host the damage would stay with task 1.",
      contained: () => "Because each task's share is capped, only the runaway task 1 falls short and the others get what they demand. Task 1, however, can use only what the other tasks leave over.",
      done: summary.en,
    },
    announce: step => `Step ${step} measurement complete.`,
  },
} satisfies Record<Language, ConsolidationCopy>;

export function observe(state: ConsolidationState, config: ConsolidationConfig): Observation {
  if (state.step === 0) return "start";
  if (state.step < spikeStart) return "calm";
  if (state.step > lastSpikeStep(config)) return "done";
  if (state.shared.unservedPerStep.at(-1) === 0) return "absorbed";
  if (config.scenario === "hot") return "noisy";
  return config.scenario === "hotLimited" ? "contained" : "overloaded";
}
