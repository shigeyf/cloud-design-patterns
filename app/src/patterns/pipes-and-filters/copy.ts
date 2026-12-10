import type { Language } from "../../app/language";
import { messageCount } from "./model";
import type { PipesScenario, PipesSettings, PipesState, Stage } from "./model";

export type PipesText = Record<
  "scenario" | "purpose" | "monolith" | "pipeline" | "monolithDescription" | "queue" | "inProcess" | "observationTitle" |
  "entering" | "processing" | "completed" | "working" | "depth" | "maxDepth" | "latency" | "throughput" | "workers" |
  "finishedAt" | "noValue" | "virtualNote",
  string
> & {
  scenarios: Record<PipesScenario, string>;
  fields: Record<keyof PipesSettings, string>;
  filters: readonly [string, string, string];
  observations: {
    idle: string;
    flowing: string;
    scaledOut: string;
    drained: (peak: number) => string;
    bottleneck: (filter: string) => string;
    stillBottleneck: (filter: string) => string;
    done: (pipelineStep: number, monolithStep: number) => string;
  };
  pipelineDescription: (workers: number) => string;
  pipe: (index: number) => string;
  arrived: (count: number) => string;
  done: (count: number) => string;
  steps: (count: number) => string;
  arrival: (interval: number) => string;
  profile: (scenario: PipesScenario, stages: readonly Stage[]) => string;
  stepsValue: (count: number) => string;
  rate: (perStep: number) => string;
  stepValue: (step: number) => string;
  summary: (state: PipesState) => string;
};

const format = {
  ja: new Intl.NumberFormat("ja", { maximumFractionDigits: 2 }),
  en: new Intl.NumberFormat("en", { maximumFractionDigits: 2 }),
};

function pipeDepths(state: PipesState) {
  return state.pipeline.stages.map(stage => stage.waiting.length).join(" / ");
}

export const pipesCopy = {
  ja: {
    scenario: "シナリオ",
    purpose: "大きな処理を、独立したフィルター（段階）に分けてパイプ（キュー）でつなぎます。たとえば画像のアップロードを、検証・加工・公開に分けて処理する流れです。同じ到着を、1 つにまとめた場合と比べます。",
    scenarios: { balanced: "段階の処理時間が均等", slowStage: "1 つの段階だけ遅い", scaleOut: "遅い段階だけ増強" },
    fields: {
      interval: "到着間隔（ステップごとに 1 件）",
      slowDuration: "「加工」の処理時間（ステップ／件）",
      slowInstances: "「加工」のインスタンス数（増強シナリオ）",
    },
    filters: ["検証", "加工", "公開"],
    monolith: "パイプなし（モノリス）",
    monolithDescription: "1 つのプロセッサが、1 件ごとに検証・加工・公開をすべて終えてから、次の 1 件を取ります。ワーカーは 1 つです。",
    pipeline: "パイプとフィルターあり",
    pipelineDescription: workers => `独立した 3 つのフィルターをパイプでつなぎます。各フィルターは自分の入力パイプから取り、別々のメッセージを同時に処理します。ワーカーは合計 ${workers} です。`,
    queue: "キュー",
    pipe: index => `パイプ ${index}`,
    inProcess: "プロセス内の呼び出し",
    arrived: count => `到着 ${count} / ${messageCount}`,
    done: count => `完了 ${count}`,
    steps: count => `${count} ステップ`,
    arrival: interval => `${interval} ステップごとに 1 件、合計 ${messageCount} 件が到着します。`,
    profile: (scenario, stages) => scenario === "balanced"
      ? "どの段階も 1 ステップ／件です（「加工」の設定は使いません）。"
      : `処理時間（ステップ／件）：検証 ${stages[0].duration}、加工 ${stages[1].duration}（インスタンス ${stages[1].instances}）、公開 ${stages[2].duration}。`,
    entering: "パイプに入る",
    processing: "処理を開始・完了",
    completed: "完了",
    working: "処理中（段階別）",
    depth: "待ち件数（パイプ別）",
    maxDepth: "待ち件数の最大",
    latency: "平均所要（到着〜完了）",
    throughput: "処理量（件／ステップ）",
    workers: "ワーカー数",
    finishedAt: "全件の完了",
    noValue: "—",
    stepsValue: count => `${format.ja.format(count)} ステップ`,
    rate: perStep => format.ja.format(perStep),
    stepValue: step => `ステップ ${step}`,
    observationTitle: "ここに注目",
    observations: {
      idle: "「再生」か「1ステップ」から始めてください。左は 1 つのプロセッサが全段階を終えるまで次を取れず、右は段階ごとのフィルターが別々のメッセージを同時に処理します。",
      flowing: "右では、段階ごとに別のメッセージが同時に処理され、パイプはほとんど溜まりません。左は 1 件が全段階を終えるまで次のメッセージを取れません。",
      scaledOut: "インスタンスを増やしたのは遅い「加工」だけです。手前のパイプが短く保たれ、他の段階は 1 つのままで足ります。",
      drained: peak => `パイプの待ちは今は解消しましたが、最大 ${peak} 件まで溜まりました。最も遅い段階が全体の処理量を決めます。`,
      bottleneck: filter => `「${filter}」の手前のパイプが膨らんでいます。最も遅いフィルターが全体の処理量を決め、他の段階は待たされます。増強が必要なのはこの段階だけです。`,
      stillBottleneck: filter => `「${filter}」を増やしても到着にまだ追いつかず、手前のパイプが伸びています。インスタンスをさらに増やすか、段階の処理時間を見直します。`,
      done: (pipelineStep, monolithStep) => `全 ${messageCount} 件の処理が終わりました。パイプライン：ステップ ${pipelineStep}、モノリス：ステップ ${monolithStep}。`,
    },
    virtualNote: "ステップ数・件数・ワーカー数はすべて仮想値で、Azure の実測値ではありません。",
    summary: state =>
      `到着 ${state.arrived} 件。モノリスは ${state.monolith.completed} 件完了、待ち ${state.monolith.stages[0].waiting.length} 件。` +
      `パイプラインは ${state.pipeline.completed} 件完了、パイプの待ち件数 ${pipeDepths(state)}。`,
  },
  en: {
    scenario: "Scenario",
    purpose: "Split a big job into independent filters (stages) connected by pipes (queues), such as validating, enriching, and publishing an uploaded image. The same arrivals are compared with one combined processor.",
    scenarios: { balanced: "Balanced stages", slowStage: "One slow stage", scaleOut: "Scale out the slow stage" },
    fields: {
      interval: "Arrival interval (one message every N steps)",
      slowDuration: "Enrich duration (steps per message)",
      slowInstances: "Enrich instances (scale-out scenario)",
    },
    filters: ["Validate", "Enrich", "Publish"],
    monolith: "Without pipes (monolith)",
    monolithDescription: "One processor finishes validate, enrich, and publish for one message before it takes the next. There is one worker.",
    pipeline: "With pipes and filters",
    pipelineDescription: workers => `Three independent filters are connected by pipes. Each filter takes from its own input pipe, so different messages are processed at the same time. ${workers} workers in total.`,
    queue: "Queue",
    pipe: index => `Pipe ${index}`,
    inProcess: "in-process call",
    arrived: count => `Arrived ${count} / ${messageCount}`,
    done: count => `Done ${count}`,
    steps: count => `${count} ${count === 1 ? "step" : "steps"}`,
    arrival: interval => `One message arrives every ${interval} ${interval === 1 ? "step" : "steps"}, ${messageCount} in total.`,
    profile: (scenario, stages) => scenario === "balanced"
      ? "Every stage takes 1 step per message (the Enrich settings are not used)."
      : `Steps per message: Validate ${stages[0].duration}, Enrich ${stages[1].duration} (${stages[1].instances} ${stages[1].instances === 1 ? "instance" : "instances"}), Publish ${stages[2].duration}.`,
    entering: "Enters a pipe",
    processing: "Starts or finishes processing",
    completed: "Completed",
    working: "Working (per stage)",
    depth: "Waiting (per pipe)",
    maxDepth: "Peak waiting",
    latency: "Mean time to finish",
    throughput: "Throughput (per step)",
    workers: "Workers",
    finishedAt: "All finished",
    noValue: "—",
    stepsValue: count => {
      const value = format.en.format(count);
      return `${value} ${value === "1" ? "step" : "steps"}`;
    },
    stepValue: step => `Step ${step}`,
    rate: perStep => format.en.format(perStep),
    observationTitle: "What to watch",
    observations: {
      idle: "Select Play or Next step. The left processor cannot take another message until one has been through every stage, while each filter on the right works on a different message at the same time.",
      flowing: "On the right, a different message is in each stage at the same time and the pipes barely fill. On the left, the next message waits until one message has been through every stage.",
      scaledOut: "Only the slow Enrich filter got more instances. Its input pipe stays short, and the other filters can stay at one instance.",
      drained: peak => `The pipes have drained, but one peaked at ${peak} waiting messages. The slowest stage sets the throughput of the whole pipeline.`,
      bottleneck: filter => `The pipe in front of ${filter} is growing. The slowest filter sets the pipeline's throughput and the others wait on it. Only this stage needs more capacity.`,
      stillBottleneck: filter => `${filter} has more instances, but it still cannot keep up with arrivals and its input pipe keeps growing. Add more instances or shorten the stage.`,
      done: (pipelineStep, monolithStep) => `All ${messageCount} messages are done. Pipeline: step ${pipelineStep}. Monolith: step ${monolithStep}.`,
    },
    virtualNote: "Steps, counts, and workers are virtual values, not Azure measurements.",
    summary: state =>
      `${state.arrived} arrived. Monolith: ${state.monolith.completed} completed, ${state.monolith.stages[0].waiting.length} waiting. ` +
      `Pipeline: ${state.pipeline.completed} completed, pipe depths ${pipeDepths(state)}.`,
  },
} satisfies Record<Language, PipesText>;
