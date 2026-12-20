import type { Language } from "../../app/language";
import type { Action, Fail, Lane, LaneState, Local, Mode, OrderStatus, SagaConfig, SagaState, ServiceId, StepAction } from "./model";
import { consistency, standing } from "./model";

export type SagaText = {
  keyPoint: string;
  fail: string;
  failOptions: Record<Fail, [name: string, description: string]>;
  mode: string;
  modeOptions: Record<Mode, [name: string, description: string]>;
  scriptTitle: string;
  scriptHelp: string;
  step: (action: StepAction) => string;
  plain: string;
  plainHint: string;
  saga: string;
  sagaHint: string;
  serviceName: Record<ServiceId, string>;
  serviceRole: string;
  driver: Record<"plain" | Mode, [name: string, role: string]>;
  logTitle: Record<"plain" | Mode, string>;
  emptyLog: string;
  local: (service: ServiceId, local: Local) => string;
  order: (status: OrderStatus) => string;
  idle: string;
  wire: (lane: Lane, mode: Mode, action: StepAction) => [down: string, up: string];
  message: (lane: Lane, mode: Mode, action: Action | null) => string;
  standing: string;
  compensations: string;
  orderState: string;
  verdict: (lane: LaneState) => string;
  summary: (state: SagaState) => string;
  observationTitle: string;
  observation: (state: SagaState, config: SagaConfig) => string;
};

const serviceNames = {
  ja: { stock: "在庫サービス", payment: "決済サービス", shipment: "配送サービス" },
  en: { stock: "Stock service", payment: "Payment service", shipment: "Shipping service" },
} satisfies Record<Language, Record<ServiceId, string>>;

const standingLabels = {
  ja: { stock: "在庫の確保", payment: "支払いの請求", shipment: "配送の手配" },
  en: { stock: "the stock reservation", payment: "the payment charge", shipment: "the shipment" },
} satisfies Record<Language, Record<ServiceId, string>>;

const standingList = (lane: LaneState, language: Language) => standing(lane).map(service => standingLabels[language][service]);

export const sagaCopy = {
  ja: {
    keyPoint: "サービスごとに別のデータベースを持つと、1つの ACID トランザクションで注文全体を囲めません。Saga は、各サービスのローカルトランザクションを順に実行し、途中で失敗したら完了済みのステップを補償して整合した状態に戻します。",
    fail: "失敗させるステップ",
    failOptions: {
      none: ["失敗なし", "3つのステップがすべて成功します。"],
      payment: ["決済が失敗する", "在庫は確保済みで、2番目の決済ステップが失敗します。"],
      shipment: ["配送の手配が失敗する", "在庫確保と決済は確定済みで、最後の配送ステップが失敗します。"],
    },
    mode: "Saga の進め方",
    modeOptions: {
      orchestration: ["オーケストレーション", "オーケストレーターが各サービスへ命令を送り、結果を見て次の命令か補償を決めます。"],
      choreography: ["コレオグラフィ", "各サービスがイベントを発行し、関係するサービスがそれを購読して自分で動きます。中央の指揮者はいません。"],
    },
    scriptTitle: "注文の流れ",
    scriptHelp: "1ステップが1つのローカルトランザクション（または補償）です。「Saga の進め方」を切り替えても、結果は同じで、誰が次を決めるかだけが変わります。",
    step: ({ phase, service, ok }) => phase === "compensate" ? `補償: ${verbs.ja.compensate[service]}` : `${verbs.ja.forward[service]}${ok ? "" : "（失敗）"}`,
    plain: "Saga なし",
    plainHint: "各サービスが自分のDBにコミットするだけ。失敗時の取り消しは誰も行わない",
    saga: "Saga あり",
    sagaHint: "失敗したら、完了済みのステップを逆順に補償する",
    serviceName: serviceNames.ja,
    serviceRole: "ローカルトランザクション（専用DB）",
    driver: {
      plain: ["注文 API", "サービスを順に呼ぶだけ。失敗時の処理は持たない"],
      orchestration: ["オーケストレーター", "命令を送り、結果を Saga ログに保存して次を決める"],
      choreography: ["イベントバス", "発行されたイベントを購読者へ配るだけで、全体は指揮しない"],
    },
    logTitle: {
      plain: "注文 API が受け取った結果",
      orchestration: "Saga ログ（保存された進行状況）",
      choreography: "バスを流れたイベント",
    },
    emptyLog: "まだなし",
    local: (service, local) => localLabels.ja[service][local],
    order: status => ({ pending: "処理中", confirmed: "確定", failed: "失敗（取り消されない）", compensating: "補償中", cancelled: "取消済み" })[status],
    idle: "動きなし",
    wire: (lane, mode, { command, trigger, event, ok }) => lane === "plain" ? [command, ok ? "OK" : "エラー"]
      : mode === "orchestration" ? [command, event] : [trigger, event],
    message: (lane, mode, action) => {
      if (!action) return "未実行";
      if (action.phase === "idle") return lane === "plain" ? "誰も取り消さない。確定済みのローカルトランザクションはそのまま残る。" : "—";
      const { phase, service, ok, command, trigger, event } = action;
      const name = serviceNames.ja[service];
      if (lane === "plain") return ok ? `注文 API → ${name}: ${command}。${name}が自分のDBにコミットした。`
        : `注文 API → ${name}: ${command}。失敗。注文は失敗扱いになるが、前のステップのコミットは取り消されない。`;
      if (mode === "orchestration") {
        if (phase === "compensate") return `オーケストレーター → ${name}: 補償命令 ${command}。完了し、${event} を返信。`;
        return ok ? `オーケストレーター → ${name}: 命令 ${command}。成功し、${event} を返信。`
          : `${name}が ${event} を返信。オーケストレーターは Saga ログに失敗を記録し、補償を始める。`;
      }
      if (phase === "compensate") return `${name}が ${trigger} を受け取り、補償 ${command} を実行。${event} を発行。`;
      return ok ? `${name}が ${trigger} を受け取り、ローカルコミット。${event} を発行。`
        : `${name}が ${trigger} を受け取ったが失敗。${event} を発行し、購読している前段のサービスが補償を始める。`;
    },
    standing: "確定したまま残る操作",
    compensations: "実行した補償",
    orderState: "注文の状態",
    verdict: lane => {
      const state = consistency(lane);
      if (state === "running") return lane.last ? "進行中: 全体が整合するまで、途中の状態が他の処理から見える。" : "未実行";
      if (state === "inconsistent") return `不整合: 注文は失敗なのに、${standingList(lane, "ja").join("、")}が確定したまま。`;
      return lane.order === "confirmed" ? "整合: 3つのローカルトランザクションがすべて確定。" : "整合: 確定済みのステップをすべて補償し、注文は取消済み。";
    },
    summary: ({ step, plain, saga }) => step === 0 ? "未開始。"
      : `ステップ ${step}。Saga なしは${consistencyWords.ja[consistency(plain)]}、Saga ありは${consistencyWords.ja[consistency(saga)]}。`,
    observationTitle: "観察",
    observation: ({ step, total, plain }, { fail, mode }) => {
      if (step === 0) return "「1ステップ」または「再生」で、同じ注文を両方のレーンに流します。";
      if (fail === "none") return step < total ? "どちらのレーンも、同じようにローカルトランザクションを順に確定していきます。"
        : "失敗がなければ、どちらも3つのステップを確定して注文が完了します。Saga が違いを生むのは、途中で失敗したときです。";
      if (step < total) {
        return plain.order === "failed" ? "Saga なしでは、確定済みの操作がそのまま残ります。Saga ありでは、完了済みのステップを逆順に補償しています。この間、途中の状態（在庫だけ確保済みなど）は他の処理から見えます。Saga は分離性を提供しません。"
          : "ここまでは両レーンとも同じです。失敗が起きるステップに注目してください。";
      }
      const closing = mode === "orchestration"
        ? "オーケストレーターが Saga ログを見て、次に補償するステップを決めました。"
        : "各サービスが失敗イベントを購読して自分で補償しました。全体の進行を1か所で見ることはできません。";
      return `Saga なしでは、注文は失敗なのに ${standingList(plain, "ja").join("、")}が確定したままです（顧客は課金されたのに商品が届かない状態）。Saga ありでは、完了済みのステップを逆順に補償し、注文取消で整合しました。${closing}`;
    },
  },
  en: {
    keyPoint: "When each service owns its database, one ACID transaction cannot wrap the whole order. A saga runs each service's local transaction in turn, and when a later step fails it compensates the completed steps to return to a consistent state.",
    fail: "Step that fails",
    failOptions: {
      none: ["No failure", "All three steps succeed."],
      payment: ["Payment fails", "Stock is already reserved; the second step, payment, fails."],
      shipment: ["Shipment fails", "Stock and payment are already committed; the last step, shipment, fails."],
    },
    mode: "How the saga is coordinated",
    modeOptions: {
      orchestration: ["Orchestration", "An orchestrator sends commands to each service and uses the replies to decide the next command or a compensation."],
      choreography: ["Choreography", "Each service publishes events, and the services that care subscribe and act on their own. There is no central coordinator."],
    },
    scriptTitle: "Order flow",
    scriptHelp: "Each step is one local transaction (or one compensation). Switching how the saga is coordinated does not change the outcome, only who decides what comes next.",
    step: ({ phase, service, ok }) => phase === "compensate" ? `Compensate: ${verbs.en.compensate[service]}` : `${verbs.en.forward[service]}${ok ? "" : " (fails)"}`,
    plain: "Without a saga",
    plainHint: "Each service just commits to its own database. Nobody undoes anything on failure",
    saga: "With a saga",
    sagaHint: "On failure, completed steps are compensated in reverse order",
    serviceName: serviceNames.en,
    serviceRole: "Local transaction (own database)",
    driver: {
      plain: ["Order API", "Only calls the services in turn. Has no failure handling"],
      orchestration: ["Orchestrator", "Sends commands, stores progress in the saga log, and decides what is next"],
      choreography: ["Event bus", "Only delivers published events to subscribers. Does not coordinate the whole"],
    },
    logTitle: {
      plain: "Results the Order API received",
      orchestration: "Saga log (persisted progress)",
      choreography: "Events that passed through the bus",
    },
    emptyLog: "None yet",
    local: (service, local) => localLabels.en[service][local],
    order: status => ({ pending: "In progress", confirmed: "Confirmed", failed: "Failed (nothing undone)", compensating: "Compensating", cancelled: "Cancelled" })[status],
    idle: "No activity",
    wire: (lane, mode, { command, trigger, event, ok }) => lane === "plain" ? [command, ok ? "OK" : "Error"]
      : mode === "orchestration" ? [command, event] : [trigger, event],
    message: (lane, mode, action) => {
      if (!action) return "Not run";
      if (action.phase === "idle") return lane === "plain" ? "Nobody undoes anything. The committed local transactions stay as they are." : "—";
      const { phase, service, ok, command, trigger, event } = action;
      const name = serviceNames.en[service];
      if (lane === "plain") return ok ? `Order API → ${name}: ${command}. The service committed to its own database.`
        : `Order API → ${name}: ${command}. It failed. The order is marked failed, but the earlier steps stay committed.`;
      if (mode === "orchestration") {
        if (phase === "compensate") return `Orchestrator → ${name}: compensation command ${command}. Done; it replies ${event}.`;
        return ok ? `Orchestrator → ${name}: command ${command}. It succeeds and replies ${event}.`
          : `${name} replies ${event}. The orchestrator records the failure in the saga log and starts compensating.`;
      }
      if (phase === "compensate") return `${name} receives ${trigger} and runs the compensation ${command}. It publishes ${event}.`;
      return ok ? `${name} receives ${trigger} and commits locally. It publishes ${event}.`
        : `${name} receives ${trigger} but fails. It publishes ${event}, and the earlier service that subscribes starts compensating.`;
    },
    standing: "Operations still committed",
    compensations: "Compensations run",
    orderState: "Order state",
    verdict: lane => {
      const state = consistency(lane);
      if (state === "running") return lane.last ? "In progress: until everything is consistent, intermediate states are visible to other work." : "Not run";
      if (state === "inconsistent") return `Inconsistent: the order failed, yet ${standingList(lane, "en").join(" and ")} stay committed.`;
      return lane.order === "confirmed" ? "Consistent: all three local transactions are committed." : "Consistent: every committed step was compensated and the order is cancelled.";
    },
    summary: ({ step, plain, saga }) => step === 0 ? "Not started."
      : `Step ${step}. Without a saga: ${consistencyWords.en[consistency(plain)]}. With a saga: ${consistencyWords.en[consistency(saga)]}.`,
    observationTitle: "What to notice",
    observation: ({ step, total, plain }, { fail, mode }) => {
      if (step === 0) return "Use Next step or Play to send the same order through both lanes.";
      if (fail === "none") return step < total ? "Both lanes commit the local transactions one after another in the same way."
        : "With no failure, both lanes commit all three steps and the order completes. A saga matters when a step fails midway.";
      if (step < total) {
        return plain.order === "failed" ? "Without a saga, the committed operations simply stay. With a saga, the completed steps are being compensated in reverse order. In the meantime, intermediate states (for example, only stock reserved) are visible to other work. A saga does not provide isolation."
          : "Both lanes are identical so far. Watch the step where the failure happens.";
      }
      const closing = mode === "orchestration"
        ? "The orchestrator read its saga log to decide which step to compensate next."
        : "Each service subscribed to the failure event and compensated on its own. No single place sees the whole progress.";
      return `Without a saga, the order failed while ${standingList(plain, "en").join(" and ")} stay committed (the customer is charged but nothing ships). With a saga, the completed steps were compensated in reverse order and the order ended cancelled and consistent. ${closing}`;
    },
  },
} satisfies Record<Language, SagaText>;

const verbs = {
  ja: {
    forward: { stock: "在庫を確保", payment: "支払いを請求", shipment: "配送を手配" },
    compensate: { stock: "在庫を解放", payment: "支払いを返金", shipment: "配送を取消" },
  },
  en: {
    forward: { stock: "Reserve stock", payment: "Charge payment", shipment: "Create shipment" },
    compensate: { stock: "Release stock", payment: "Refund payment", shipment: "Cancel shipment" },
  },
} satisfies Record<Language, Record<"forward" | "compensate", Record<ServiceId, string>>>;

const localLabels = {
  ja: {
    stock: { none: "未実行", committed: "確保済み", failed: "失敗", compensated: "解放済み" },
    payment: { none: "未実行", committed: "請求済み", failed: "失敗", compensated: "返金済み" },
    shipment: { none: "未実行", committed: "手配済み", failed: "失敗", compensated: "取消済み" },
  },
  en: {
    stock: { none: "Not run", committed: "Reserved", failed: "Failed", compensated: "Released" },
    payment: { none: "Not run", committed: "Charged", failed: "Failed", compensated: "Refunded" },
    shipment: { none: "Not run", committed: "Created", failed: "Failed", compensated: "Cancelled" },
  },
} satisfies Record<Language, Record<ServiceId, Record<Local, string>>>;

const consistencyWords = {
  ja: { running: "進行中", consistent: "整合", inconsistent: "不整合" },
  en: { running: "in progress", consistent: "consistent", inconsistent: "inconsistent" },
};
