import type { Language } from "../../app/language";
import { arrivalWindow, crashAfter, downSteps, lockSteps, remaining } from "./model";
import type { ConsumerScenario, ConsumerSettings, ConsumerState, Lane } from "./model";

export type ConsumerText = Record<
  "scenario" | "purpose" | "assumption" | "single" | "singleDescription" | "producer" | "queue" | "idle" | "down" | "thisStep" |
  "completed" | "waiting" | "inFlight" | "redelivered" | "handled" | "totalCompleted" | "legendDone" | "legendWait" | "legendRetry" |
  "observationTitle",
  string
> & {
  scenarios: Record<ConsumerScenario, string>;
  fields: Record<keyof ConsumerSettings, string>;
  observations: Record<"idle" | "arriving" | "crash" | "lockWait" | "returned" | "draining" | "groupDone" | "bothDone", string>;
  group: (count: number) => string;
  groupDescription: (count: number) => string;
  profile: (scenario: ConsumerScenario, settings: ConsumerSettings) => string;
  consumer: (index: number) => string;
  busy: (id: number) => string;
  arrivals: (count: number, total: number) => string;
  laneStep: (lane: Lane) => string;
  handledList: (counts: readonly number[]) => string;
  summary: (state: ConsumerState) => string;
};

export const consumerCopy = {
  ja: {
    scenario: "シナリオ",
    purpose: "同じキューを複数のコンシューマーが取り合い、メッセージを 1 件ずつ分担して処理します。到着の多い時間帯でも、コンシューマーを増やすだけでバックログを短時間で消化できます。",
    assumption: `デモの仮定：到着は最初の ${arrivalWindow} ステップだけです。1 件の処理にかかるステップ数は設定値のとおり固定で、メッセージの順序や優先度は考慮しません。実際の処理時間や料金を示すものではありません。`,
    scenarios: { scale: "処理を分担して消化", crash: "コンシューマーの障害" },
    fields: { consumers: "コンシューマー数", arrivals: "到着件数（件／ステップ）", work: "1 件の処理時間（ステップ）" },
    profile: (scenario, { arrivals, work }) =>
      scenario === "scale"
        ? `ステップ 1〜${arrivalWindow} に毎回 ${arrivals} 件が到着し、1 件の処理に ${work} ステップかかります。`
        : `到着と処理時間は同じです。さらに、コンシューマー 1 がステップ ${crashAfter} 以降で最初に処理中となったタイミングで停止し、${downSteps} ステップ後に復旧します。ロックは ${lockSteps} ステップで切れます。`,
    single: "コンシューマー 1 台",
    singleDescription: "1 台のコンシューマーがキューを順に処理します。処理能力はその 1 台で決まります。",
    group: count => `競合コンシューマー（${count} 台）`,
    groupDescription: count => `${count} 台がロックを取り合い、取れた 1 台だけがその 1 件を処理します。空いた順に次のメッセージを受け取ります。`,
    producer: "到着",
    queue: "キュー",
    idle: "待機",
    down: "停止中",
    consumer: index => `コンシューマー ${index + 1}`,
    busy: id => `#${id} 処理中`,
    arrivals: (count, sum) => `各方式に ${count} 件到着（累計 ${sum} 件）`,
    thisStep: "このステップ",
    completed: "完了",
    waiting: "キュー待ち",
    inFlight: "処理中",
    redelivered: "再配信",
    handled: "コンシューマー別の処理件数",
    totalCompleted: "完了累計",
    laneStep: lane =>
      `受信 ${lane.claimed.length} 件・完了 ${lane.finished.length} 件` +
      (lane.crashedNow ? "・コンシューマー 1 が停止" : "") + (lane.returned ? `・${lane.returned} 件がキューへ戻る` : ""),
    handledList: counts => counts.map((count, index) => `${index + 1}: ${count}`).join(" / "),
    legendDone: "完了",
    legendWait: "到着・受信",
    legendRetry: "再配信（配信 2 回目以降）",
    observationTitle: "ここに注目",
    observations: {
      idle: "「再生」か「1ステップ」から始めてください。同じ到着件数でも、処理を分担できる右のキューは短時間で空になります。",
      arriving: "各メッセージはどれか 1 台だけが受け取ります。右はコンシューマーが並行して受け取るので、左より待ち行列が伸びにくくなります。",
      crash: "処理中のコンシューマーが停止しました。メッセージはまだ完了しておらず、ロックされたままです。左は処理する台がなくなり全体が止まっています。",
      lockWait: "ロックが切れるまでそのメッセージは他の台に渡りません。他のコンシューマーは別のメッセージを処理し続けます。",
      returned: "ロックの期限が切れ、メッセージがキューの先頭に戻りました。別のコンシューマーが再配信を受け取って処理します。途中まで進んだ処理が重複して実行され得るため、処理は冪等にします。",
      draining: "到着は終わり、残りを消化中です。右は複数台で並行して取り出すため、左より早く空になります。",
      groupDone: "右のキューは空になりました。左はまだバックログが残っています。台数を増やしても、1 件の処理時間そのものは短くなりません。",
      bothDone: "両方のキューが空になりました。違いは、バックログを消化するまでのステップ数です。",
    },
    summary: ({ step, single, group }) =>
      `ステップ ${step}。コンシューマー 1 台：完了 ${single.completed} 件、残り ${remaining(single)} 件。` +
      `競合コンシューマー：完了 ${group.completed} 件、残り ${remaining(group)} 件、再配信 ${group.redelivered} 件。`,
  },
  en: {
    scenario: "Scenario",
    purpose: "Several consumers compete for messages on the same queue and share the work, one message each. When traffic peaks, adding consumers drains the backlog sooner.",
    assumption: `Demo assumption: messages arrive only during the first ${arrivalWindow} steps. Each message takes the configured number of steps, and message order and priority are ignored. These are not real processing times or costs.`,
    scenarios: { scale: "Sharing the work", crash: "A consumer fails" },
    fields: { consumers: "Number of consumers", arrivals: "Arrivals per step", work: "Processing time per message (steps)" },
    profile: (scenario, { arrivals, work }) =>
      scenario === "scale"
        ? `${arrivals} messages arrive at each of steps 1–${arrivalWindow}; each takes ${work} steps to process.`
        : `Same arrivals and processing time. In addition, consumer 1 stops the first time it holds a message at step ${crashAfter} or later, and recovers ${downSteps} steps later. The lock expires after ${lockSteps} steps.`,
    single: "One consumer",
    singleDescription: "A single consumer works through the queue in turn. Its capacity alone sets the throughput.",
    group: count => `Competing consumers (${count})`,
    groupDescription: count => `${count} consumers compete for the lock, and only the one that wins processes that message. Each takes the next message as soon as it is free.`,
    producer: "Arrivals",
    queue: "Queue",
    idle: "idle",
    down: "down",
    consumer: index => `Consumer ${index + 1}`,
    busy: id => `#${id} working`,
    arrivals: (count, sum) => `Arrivals per lane: ${count} (${sum} total)`,
    thisStep: "This step",
    completed: "Completed",
    waiting: "Waiting in queue",
    inFlight: "In progress",
    redelivered: "Redelivered",
    handled: "Handled per consumer",
    totalCompleted: "Total completed",
    laneStep: lane =>
      `received ${lane.claimed.length}, completed ${lane.finished.length}` +
      (lane.crashedNow ? ", consumer 1 stopped" : "") + (lane.returned ? `, ${lane.returned} returned to the queue` : ""),
    handledList: counts => counts.map((count, index) => `${index + 1}: ${count}`).join(" / "),
    legendDone: "Completed",
    legendWait: "Arrived / received",
    legendRetry: "Redelivered (2nd delivery or later)",
    observationTitle: "What to watch",
    observations: {
      idle: "Select Play or Next step. With the same arrivals, the queue on the right empties sooner because the work is shared.",
      arriving: "Each message goes to exactly one consumer. On the right, consumers receive messages in parallel, so the queue grows less than on the left.",
      crash: "A consumer that was processing has stopped. Its message is not complete and stays locked. On the left, nothing can process the queue any more.",
      lockWait: "Until the lock expires, that message is not given to anyone else. The other consumers keep working on other messages.",
      returned: "The lock expired and the message went back to the front of the queue. Another consumer receives it as a redelivery. Work may run twice, so make processing idempotent.",
      draining: "Arrivals have ended and the rest is draining. On the right, several consumers pull in parallel, so it empties sooner than the left.",
      groupDone: "The queue on the right is empty. The left still has a backlog. More consumers do not make a single message faster.",
      bothDone: "Both queues are empty. The difference is how many steps it took to clear the backlog.",
    },
    summary: ({ step, single, group }) =>
      `Step ${step}. One consumer: ${single.completed} completed, ${remaining(single)} remaining. ` +
      `Competing consumers: ${group.completed} completed, ${remaining(group)} remaining, ${group.redelivered} redelivered.`,
  },
} satisfies Record<Language, ConsumerText>;
