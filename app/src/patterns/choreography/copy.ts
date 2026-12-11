import type { Language } from "../../app/language";
import { notificationAddedAt, outageStart } from "./model";
import type { ChoreographyConfig, ChoreographyScenario, ChoreographySettings, ChoreographyState, ServiceId } from "./model";

type Context = { state: ChoreographyState; config: ChoreographyConfig };

export type ObservationKey =
  | "idle" | "normalRunning" | "normalDone" | "outageBefore" | "outageActive" | "outageResumed" | "outageMissed"
  | "addPending" | "added";

export type ChoreographyText = Record<
  | "scenario" | "purpose" | "assumption" | "orchestrated" | "orchestratedDescription" | "choreographed" | "choreographedDescription"
  | "client" | "controller" | "bus" | "down" | "notAdded" | "subscribed" | "redeployed" | "legendSuccess" | "legendWait" | "legendFailure"
  | "completed" | "stopped" | "waiting" | "average" | "messages" | "changed" | "noAverage"
  | "traceTitle" | "traceHelp" | "traceFilter" | "traceAll" | "traceEmpty" | "traceLatest" | "held" | "noSubscriber" | "observationTitle",
  string
> & {
  scenarios: Record<ChoreographyScenario, string>;
  fields: Record<keyof ChoreographySettings, string>;
  services: Record<ServiceId, string>;
  profile: Record<ChoreographyScenario, (settings: ChoreographySettings) => string>;
  managing: (count: number) => string;
  processing: (count: number) => string;
  waitingCount: (count: number) => string;
  stoppedCount: (count: number) => string;
  steps: (value: number) => string;
  stepLabel: (step: number) => string;
  traceOption: (order: number) => string;
  observations: Record<ObservationKey, (context: Context) => string>;
  summary: (state: ChoreographyState) => string;
};

const jaNumber = (value: number) => new Intl.NumberFormat("ja", { maximumFractionDigits: 1 }).format(value);
const enNumber = (value: number) => new Intl.NumberFormat("en", { maximumFractionDigits: 1 }).format(value);

const average = ({ choreographed }: ChoreographyState) => choreographed.totalSteps / Math.max(1, choreographed.completed);
const outageRange = ({ settings }: ChoreographyConfig) => `${outageStart}–${outageStart + settings.outage - 1}`;

export const choreographyCopy: Record<Language, ChoreographyText> = {
  ja: {
    scenario: "シナリオ",
    purpose: "注文を「決済 → 在庫 → 出荷」の順に処理する同じ業務を、中央のコントローラーが指揮する方式と、サービス同士がイベントで連鎖する方式で比べます。",
    assumption: "デモの仮定：注文は 1 ステップに 1 件届き、各サービスは複数の注文を同時に処理できます。ステップ数ややり取りの数は仮想値で、Azure の実測値ではありません。",
    scenarios: { normal: "通常の注文フロー", outage: "在庫サービスが一時停止", newParticipant: "通知サービスを追加" },
    fields: { orders: "注文数", duration: "各サービスの処理時間（ステップ）", outage: "在庫サービスの停止期間（ステップ）" },
    profile: {
      normal: ({ orders, duration }) => `注文 ${orders} 件。各サービスの処理は ${duration} ステップです。`,
      outage: ({ orders, duration, outage }) =>
        `注文 ${orders} 件。各サービスの処理は ${duration} ステップ。在庫サービスはステップ ${outageStart}〜${outageStart + outage - 1} に停止します。左のコントローラーは再試行せず、呼び出しが失敗するとその注文の流れを中断する仮定です。`,
      newParticipant: ({ orders, duration }) =>
        `注文 ${orders} 件。各サービスの処理は ${duration} ステップ。ステップ ${notificationAddedAt} に、出荷後にお客様へ知らせる「通知」サービスを追加します。`,
    },
    orchestrated: "中央のコントローラーが指揮",
    orchestratedDescription: "コントローラーが決済・在庫・出荷を順に呼び出し、返事を待ちます。流れを知っているのはコントローラーだけです。",
    choreographed: "各サービスがイベントに反応（コレオグラフィー）",
    choreographedDescription: "各サービスはイベントバスのイベントを購読し、自分の仕事が終わると次のイベントを発行します。コントローラーはありません。",
    client: "クライアント",
    controller: "コントローラー",
    bus: "イベントバス（トピック）",
    down: "停止中",
    notAdded: "未追加",
    subscribed: "購読を追加",
    redeployed: "再展開 ×1",
    services: { order: "注文", payment: "決済", inventory: "在庫", shipping: "出荷", notification: "通知" },
    managing: count => `管理中 ${count}`,
    processing: count => `処理中 ${count}`,
    waitingCount: count => `待機 ${count}`,
    stoppedCount: count => `停止 ${count}`,
    legendSuccess: "呼び出し・イベント",
    legendWait: "購読で待機",
    legendFailure: "呼び出し失敗",
    completed: "完了した注文",
    stopped: "停止した注文",
    waiting: "待機中の注文",
    average: "完了までの平均",
    noAverage: "—",
    messages: "やり取りの数",
    changed: "変更した既存コンポーネント",
    steps: value => `${jaNumber(value)} ステップ`,
    stepLabel: step => `ステップ ${step}`,
    traceTitle: "右：イベントログ（相関 ID）",
    traceHelp: "全体を指揮する場所がないため、流れは相関 ID が同じイベントをつなげて追います。",
    traceFilter: "相関 ID で絞り込み",
    traceAll: "すべて（混在して表示）",
    traceOption: order => `order-${order} だけ`,
    traceEmpty: "1 ステップ進めるとイベントが記録されます。",
    traceLatest: "最新 8 件を表示",
    held: "在庫の購読で待機（在庫サービス停止中）",
    noSubscriber: "購読者なし",
    observationTitle: "ここに注目",
    observations: {
      idle: () => "「再生」か「1ステップ」から始めてください。左はコントローラーが各サービスを順に呼び出し、右はサービス同士がイベントでつながります。",
      normalRunning: () =>
        "同じ注文を同じ順序で処理しています。違いは経路です。左はすべての呼び出しがコントローラーを通り、右は各サービスが前のイベントに反応するだけで、中央の制御役がいません。",
      normalDone: ({ state }) =>
        `どちらも同じステップ数で完了しました（平均 ${jaNumber(average(state))} ステップ）。右には中央のコントローラーがありませんが、その代わり全体の流れは下のイベントログを相関 ID でつなげないと追えません。`,
      outageBefore: ({ config }) =>
        `在庫サービスはステップ ${outageRange(config)} に停止します。この間に在庫へ進む注文が、左右でどうなるかを見てください。`,
      outageActive: ({ state }) =>
        `左：コントローラーが停止中の在庫を呼び出して失敗し、${state.orchestrated.stopped} 件の注文が止まりました（決済済みなので補償が必要）。右：イベントは在庫の購読に残り、${state.choreographed.waiting} 件が待機しています。他のサービスは動き続けます。`,
      outageResumed: ({ state }) =>
        `在庫サービスが復旧しました。右は待機していたイベントから再開し、${state.choreographed.completed} 件が完了しています。左の停止した ${state.orchestrated.stopped} 件は、再実行や補償を別途用意しないと戻りません。`,
      outageMissed: () =>
        "停止期間中に在庫へ進んだ注文がなかったため、左右とも影響を受けませんでした。停止期間や処理時間を変えて試してください。",
      addPending: () => `ステップ ${notificationAddedAt} に通知サービスを追加します。それまでは左右とも通常どおり動きます。`,
      added: ({ state }) =>
        `通知サービスを追加しました。左はコントローラーのコードを変更して再展開する必要があります（既存コンポーネントの変更 ${state.orchestrated.changed}）。右は新しい購読者が出荷イベントを購読しただけで、既存サービスは変更不要です（変更 ${state.choreographed.changed}）。`,
    },
    summary: ({ step, orchestrated, choreographed }) =>
      `ステップ ${step}。左のコントローラー方式は ${orchestrated.completed} 件完了、${orchestrated.stopped} 件停止。` +
      `右のイベント方式は ${choreographed.completed} 件完了、${choreographed.waiting} 件待機、${choreographed.stopped} 件停止。`,
  },
  en: {
    scenario: "Scenario",
    purpose: "Process the same order flow — payment, inventory, shipping — in two ways: a central controller directs every step, or services chain themselves through events.",
    assumption: "Demo assumptions: one order arrives per step, and each service can process several orders at once. Steps and message counts are simulated, not Azure measurements.",
    scenarios: { normal: "Normal order flow", outage: "Inventory service goes down", newParticipant: "Add a notification service" },
    fields: { orders: "Orders", duration: "Service processing time (steps)", outage: "Inventory outage length (steps)" },
    profile: {
      normal: ({ orders, duration }) => `${orders} orders. Each service takes ${duration} step${duration === 1 ? "" : "s"}.`,
      outage: ({ orders, duration, outage }) =>
        `${orders} orders. Each service takes ${duration} step${duration === 1 ? "" : "s"}. Inventory is down during steps ${outageStart}–${outageStart + outage - 1}. The controller on the left does not retry: a failed call stops that order's flow.`,
      newParticipant: ({ orders, duration }) =>
        `${orders} orders. Each service takes ${duration} step${duration === 1 ? "" : "s"}. At step ${notificationAddedAt}, a Notification service is added to tell customers after shipping.`,
    },
    orchestrated: "Central controller directs",
    orchestratedDescription: "The controller calls payment, inventory, and shipping in turn and waits for each reply. Only the controller knows the flow.",
    choreographed: "Services react to events (choreography)",
    choreographedDescription: "Each service subscribes to events on the event bus and publishes the next event when its work is done. There is no controller.",
    client: "Client",
    controller: "Controller",
    bus: "Event bus (topic)",
    down: "Down",
    notAdded: "Not added",
    subscribed: "Subscribed",
    redeployed: "Redeploy ×1",
    services: { order: "Order", payment: "Payment", inventory: "Inventory", shipping: "Shipping", notification: "Notify" },
    managing: count => `Tracking ${count}`,
    processing: count => `Busy ${count}`,
    waitingCount: count => `Waiting ${count}`,
    stoppedCount: count => `Stopped ${count}`,
    legendSuccess: "Call / event",
    legendWait: "Waiting in subscription",
    legendFailure: "Failed call",
    completed: "Completed orders",
    stopped: "Stopped orders",
    waiting: "Waiting orders",
    average: "Average to complete",
    noAverage: "—",
    messages: "Messages exchanged",
    changed: "Existing components changed",
    steps: value => `${enNumber(value)} ${value === 1 ? "step" : "steps"}`,
    stepLabel: step => `Step ${step}`,
    traceTitle: "Right lane: event log (correlation IDs)",
    traceHelp: "With no place that directs the whole flow, you follow it by joining events that share a correlation ID.",
    traceFilter: "Filter by correlation ID",
    traceAll: "All (interleaved)",
    traceOption: order => `order-${order} only`,
    traceEmpty: "Advance one step to start logging events.",
    traceLatest: "Showing the latest 8 entries",
    held: "Waiting in Inventory's subscription (service down)",
    noSubscriber: "no subscriber",
    observationTitle: "What to watch",
    observations: {
      idle: () => "Select Play or Next step. On the left a controller calls each service in turn; on the right the services chain through events.",
      normalRunning: () =>
        "Both lanes process the same orders in the same order; only the route differs. On the left every call passes through the controller. On the right each service just reacts to the previous event, with no central controller.",
      normalDone: ({ state }) =>
        `Both finished in the same number of steps (average ${enNumber(average(state))}). The right lane has no central controller, but the flow now lives only in the events: follow it in the log below by correlation ID.`,
      outageBefore: ({ config }) =>
        `Inventory goes down during steps ${outageRange(config)}. Watch what happens to orders that reach inventory in that window.`,
      outageActive: ({ state }) =>
        `Left: the controller's call to the down inventory service failed, stopping ${state.orchestrated.stopped} order${state.orchestrated.stopped === 1 ? "" : "s"} (payment already taken, so compensation is needed). Right: the events wait in Inventory's subscription (${state.choreographed.waiting} waiting) while the other services keep running.`,
      outageResumed: ({ state }) =>
        `Inventory is back. The right lane resumed from the waiting events and ${state.choreographed.completed} order${state.choreographed.completed === 1 ? " is" : "s are"} complete. The ${state.orchestrated.stopped} stopped on the left stay stuck unless you build a rerun or compensation.`,
      outageMissed: () =>
        "No order reached inventory during the outage, so neither lane was affected. Try a longer outage or a different processing time.",
      addPending: () => `A Notification service is added at step ${notificationAddedAt}. Until then both lanes run as usual.`,
      added: ({ state }) =>
        `The Notification service was added. On the left, the controller's code must change and be redeployed (existing components changed: ${state.orchestrated.changed}). On the right, the new subscriber just subscribes to the shipped event; no existing service changes (${state.choreographed.changed}).`,
    },
    summary: ({ step, orchestrated, choreographed }) =>
      `Step ${step}. Controller lane: ${orchestrated.completed} completed, ${orchestrated.stopped} stopped. ` +
      `Event lane: ${choreographed.completed} completed, ${choreographed.waiting} waiting, ${choreographed.stopped} stopped.`,
  },
};
