import type { Language } from "../../app/language";
import { consumeRate, downFrom, downTo, joinStep, publishWindow, redeploySteps } from "./model";
import type { PubSubLane, PubSubScenario, PubSubSettings, PubSubState, Subscriber, SubscriberStatus } from "./model";

export type PubSubText = Record<
  "scenario" | "purpose" | "assumption" | "direct" | "topic" | "directDescription" | "topicDescription" | "publisher" | "topicName" | "subscription" |
  "thisStep" | "published" | "calls" | "changes" | "delivered" | "undelivered" | "backlog" | "legendDelivered" | "legendPublished" | "legendMissed" |
  "subscribersTitle" | "observationTitle",
  string
> & {
  scenarios: Record<PubSubScenario, string>;
  fields: Record<keyof PubSubSettings, string>;
  status: Record<SubscriberStatus, string>;
  observations: Record<"idle" | "steady" | "down" | "recovered" | "joinPending" | "joined" | "finished", string>;
  profile: (scenario: PubSubScenario, settings: PubSubSettings) => string;
  subscriber: (index: number) => string;
  publishedNow: (count: number, total: number) => string;
  laneStep: (lane: PubSubLane, topic: boolean) => string;
  subscriberLine: (subscriber: Subscriber, index: number, topic: boolean, status: string) => string;
  summary: (state: PubSubState) => string;
};

const lostCount = (lane: PubSubLane) => lane.subscribers.reduce((sum, { lost }) => sum + lost, 0);
const backlogCount = (lane: PubSubLane) => lane.subscribers.reduce((sum, { backlog }) => sum + backlog, 0);

export const pubSubCopy = {
  ja: {
    scenario: "シナリオ",
    purpose: "パブリッシャーはイベントを 1 回トピックに発行するだけです。購読者ごとのサブスクリプションがメッセージのコピーを保持し、購読者は自分のペースで受け取ります。パブリッシャーは購読者の数や状態を知る必要がありません。",
    assumption: `デモの仮定：イベントは最初の ${publishWindow} ステップだけ発行します。直接呼び出しでは、停止中の購読者への呼び出しは失敗し、再送しません。サブスクリプションでは各購読者が 1 ステップに ${consumeRate} 件まで受け取れます。実際の配信速度を示すものではありません。`,
    scenarios: { steady: "全員が稼働", slow: "購読者が一時停止", add: "購読者を追加" },
    fields: { subscribers: "購読者の数", events: "発行するイベント（件／ステップ）" },
    profile: (scenario, { subscribers, events }) => {
      const base = `購読者 ${subscribers} 件へ、ステップ 1〜${publishWindow} に毎回 ${events} 件のイベントを発行します。`;
      if (scenario === "steady") return base;
      if (scenario === "slow") return `${base}購読者 1 はステップ ${downFrom}〜${downTo} の間、停止します。`;
      return `${base}ステップ ${joinStep} から購読者を 1 件追加します。直接呼び出しではパブリッシャーの改修と再展開に ${redeploySteps} ステップかかります。`;
    },
    direct: "直接呼び出し",
    topic: "トピック（発行・サブスクライブ）",
    directDescription: "パブリッシャーが購読者を 1 件ずつ呼び出します。購読者が増えるたびに、呼び出す相手と変更箇所が増えます。",
    topicDescription: "パブリッシャーは 1 回発行するだけです。サブスクリプションがメッセージを保持し、購読者が受け取れるときに配信します。",
    publisher: "発行元",
    topicName: "トピック",
    subscription: "購読",
    status: { up: "稼働", down: "停止中", absent: "未追加", pending: "未対応" },
    subscriber: index => `購読者 ${index + 1}`,
    publishedNow: (count, sum) => `イベントを ${count} 件発行（累計 ${sum} 件）`,
    thisStep: "このステップ",
    laneStep: (lane, topic) =>
      topic ? `パブリッシャーの呼び出し ${lane.callsNow} 回` : `パブリッシャーの呼び出し ${lane.callsNow} 回（購読者 1 件ごとに 1 回）`,
    subscribersTitle: "購読者ごとの結果",
    subscriberLine: ({ delivered, lost, backlog }, index, topic, status) =>
      `購読者 ${index + 1}（${status}）：` +
      `配信 ${delivered} 件${topic ? `、待機 ${backlog} 件` : `、未達 ${lost} 件`}`,
    published: "発行したイベント",
    calls: "パブリッシャーの呼び出し回数",
    changes: "パブリッシャーの改修",
    delivered: "配信済み",
    undelivered: "未達（失われた）",
    backlog: "サブスクリプションで待機",
    legendPublished: "発行・待機",
    legendDelivered: "配信",
    legendMissed: "呼び出し失敗（未達）",
    observationTitle: "ここに注目",
    observations: {
      idle: "「再生」か「1ステップ」から始めてください。同じイベントを、直接呼び出しとトピックで配信して比べます。",
      steady: "購読者が全員稼働していれば、どちらも全件を配信できます。違いはパブリッシャーの呼び出し回数です。直接呼び出しでは購読者の数だけ増え、トピックでは 1 回のままです。",
      down: "停止した購読者への呼び出しは失敗し、直接呼び出しではイベントが失われます。トピックでは、サブスクリプションがイベントを保持して回復を待ちます。",
      recovered: "購読者が回復しました。トピック側は保持していたイベントを順に配信します。直接呼び出しで失われたイベントは戻りません。",
      joinPending: "購読者の追加には、直接呼び出しではパブリッシャーの改修と再展開が必要です。それが終わるまで新しい購読者に届かないイベントがあります。トピックはサブスクリプションを作るだけで、すぐに受け取れます。",
      joined: "追加した購読者は、サブスクリプションを作成した後に発行されたイベントから受け取ります。それ以前のイベントはさかのぼって受け取れません。",
      finished: "すべての配信が終わりました。トピックではどの購読者にも欠落がありません。直接呼び出しの欠落は、呼び出し元が再送や保管の仕組みを別に持たない限り戻りません。",
    },
    summary: ({ step, published, direct, topic }) =>
      `ステップ ${step}。イベントを ${published} 件発行。直接呼び出し：呼び出し ${direct.callsNow} 回、未達の累計 ${lostCount(direct)} 件。` +
      `トピック：呼び出し ${topic.callsNow} 回、待機中 ${backlogCount(topic)} 件。`,
  },
  en: {
    scenario: "Scenario",
    purpose: "The publisher sends each event to a topic once. Each subscriber’s subscription keeps its own copy of the message, and the subscriber receives it at its own pace. The publisher does not need to know how many subscribers exist or what state they are in.",
    assumption: `Demo assumption: events are published only during the first ${publishWindow} steps. In direct calls, a call to a stopped subscriber fails and is not retried. Each subscription’s consumer can take up to ${consumeRate} messages per step. These are not real delivery speeds.`,
    scenarios: { steady: "Everyone is running", slow: "A subscriber pauses", add: "Add a subscriber" },
    fields: { subscribers: "Number of subscribers", events: "Events published per step" },
    profile: (scenario, { subscribers, events }) => {
      const base = `${events} events per step go to ${subscribers} subscribers during steps 1–${publishWindow}.`;
      if (scenario === "steady") return base;
      if (scenario === "slow") return `${base} Subscriber 1 is stopped during steps ${downFrom}–${downTo}.`;
      return `${base} One more subscriber is added from step ${joinStep}. With direct calls, changing and redeploying the publisher takes ${redeploySteps} steps.`;
    },
    direct: "Direct calls",
    topic: "Topic (publish–subscribe)",
    directDescription: "The publisher calls each subscriber one by one. Every new subscriber adds another call target and another change to the publisher.",
    topicDescription: "The publisher publishes once. Subscriptions hold the messages and deliver them whenever the subscriber can receive.",
    publisher: "Publisher",
    topicName: "Topic",
    subscription: "Subscription",
    status: { up: "running", down: "down", absent: "not added", pending: "not wired" },
    subscriber: index => `Subscriber ${index + 1}`,
    publishedNow: (count, sum) => `Published ${count} events (${sum} total)`,
    thisStep: "This step",
    laneStep: (lane, topic) =>
      topic ? `${lane.callsNow} publisher calls` : `${lane.callsNow} publisher calls (one per subscriber)`,
    subscribersTitle: "Per-subscriber results",
    subscriberLine: ({ delivered, lost, backlog }, index, topic, status) =>
      `Subscriber ${index + 1} (${status}): ` +
      `${delivered} delivered${topic ? `, ${backlog} waiting` : `, ${lost} undelivered`}`,
    published: "Events published",
    calls: "Publisher calls",
    changes: "Publisher changes",
    delivered: "Delivered",
    undelivered: "Undelivered (lost)",
    backlog: "Waiting in subscriptions",
    legendPublished: "Published / waiting",
    legendDelivered: "Delivered",
    legendMissed: "Failed call (undelivered)",
    observationTitle: "What to watch",
    observations: {
      idle: "Select Play or Next step. The same events are delivered by direct calls and through a topic so you can compare them.",
      steady: "While every subscriber is running, both approaches deliver everything. The difference is the publisher’s call count: it grows with the number of subscribers for direct calls and stays at one for the topic.",
      down: "Calls to the stopped subscriber fail, so direct calls lose those events. With the topic, the subscription keeps them and waits for recovery.",
      recovered: "The subscriber is back. The topic delivers the events it held. The events lost with direct calls do not come back.",
      joinPending: "Adding a subscriber needs a publisher change and redeploy for direct calls, so some events do not reach the new subscriber yet. The topic only needs a new subscription, and it receives immediately.",
      joined: "The added subscriber receives events published after its subscription was created. It cannot go back and receive earlier events.",
      finished: "All deliveries are done. On the topic, no subscriber has gaps. Gaps from direct calls stay unless the caller adds its own retry or storage.",
    },
    summary: ({ step, published, direct, topic }) =>
      `Step ${step}. Published ${published} events. Direct calls: ${direct.callsNow} calls, ${lostCount(direct)} undelivered in total. ` +
      `Topic: ${topic.callsNow} calls, ${backlogCount(topic)} waiting.`,
  },
} satisfies Record<Language, PubSubText>;
