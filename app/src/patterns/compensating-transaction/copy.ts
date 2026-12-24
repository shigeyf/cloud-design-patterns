import type { Language } from "../../app/language";
import type { Action, CompensationConfig, CompensationState, FailAt, Fault, Lane, LaneState, StepId, Status, Verdict } from "./model";
import { flaky, leftovers, scriptFor, steps, totals } from "./model";

export type CompensationText = {
  keyPoint: string;
  failAt: string;
  failAtOptions: Record<FailAt, [name: string, description: string]>;
  fault: string;
  faultOptions: Record<Fault, [name: string, description: string]>;
  failures: string;
  retryLimit: string;
  settingsHelp: string;
  scriptTitle: string;
  scriptHelp: string;
  script: (action: Action, lane: Lane) => string;
  naive: string;
  naiveHint: string;
  safe: string;
  safeHint: string;
  stepName: Record<StepId, string>;
  stepService: Record<StepId, string>;
  driver: Record<Lane, [name: string, role: string]>;
  trafficLegend: string;
  status: (step: StepId, status: Status) => string;
  calls: (calls: number, effects: number) => string;
  wire: (lane: Lane, action: Action, retryLimit: number) => [down: string, up: string];
  message: (lane: Lane, action: Action | null, config: CompensationConfig, state: LaneState) => string;
  leftovers: string;
  callsMetric: string;
  effectsMetric: string;
  verdict: (verdict: Verdict, lane: LaneState) => string;
  summary: (state: CompensationState) => string;
  observationTitle: string;
  observation: (state: CompensationState, config: CompensationConfig) => string;
};

const commands: Record<StepId, [book: string, undo: string]> = {
  flight: ["BookFlight", "CancelFlight"],
  hotel: ["BookHotel", "CancelHotel"],
  email: ["SendItinerary", "SendCancellationNotice"],
  car: ["BookCar", "CancelCar"],
};
const compensationId = (step: StepId) => `cmp-${steps.indexOf(step) + 1}`;

const names = {
  ja: { flight: "フライト", hotel: "ホテル", email: "確認メール", car: "レンタカー" },
  en: { flight: "Flight", hotel: "Hotel", email: "Itinerary email", car: "Car rental" },
} satisfies Record<Language, Record<StepId, string>>;

const statusLabels = {
  ja: {
    default: { idle: "未実行", booked: "予約済み", failed: "失敗", cancelled: "取消済み", corrected: "訂正済み" },
    email: { idle: "未実行", booked: "送信済み", failed: "失敗", cancelled: "取消済み", corrected: "訂正メール送信済み" },
  },
  en: {
    default: { idle: "Not run", booked: "Booked", failed: "Failed", cancelled: "Cancelled", corrected: "Corrected" },
    email: { idle: "Not run", booked: "Sent", failed: "Failed", cancelled: "Cancelled", corrected: "Correction sent" },
  },
} satisfies Record<Language, Record<"default" | "email", Record<Status, string>>>;

const list = (language: Language, items: readonly StepId[]) => items.map(step => names[language][step]).join(language === "ja" ? "、" : ", ");

function wire(lane: Lane, action: Action, retryLimit: number, language: Language): [string, string] {
  if (action.kind === "idle") return ["", ""];
  const [book, undo] = commands[action.step];
  const ja = language === "ja";
  if (action.kind === "forward") return [book, action.ok ? "OK" : ja ? "空きなし" : "No availability"];
  if (lane === "naive") {
    if (action.step === "email") return [ja ? "メールの取り消し" : "Unsend email", ja ? "不可能" : "Not possible"];
    return [undo, action.result === "done" ? "OK" : ja ? "タイムアウト" : "Timeout"];
  }
  const down = `${undo} · ${compensationId(action.step)}`;
  if (action.result === "done") return [down, action.duplicate ? (ja ? "OK（取消済み）" : "OK (already applied)") : "OK"];
  return [down, action.attempt >= retryLimit ? (ja ? "タイムアウト（上限）" : "Timeout (limit)") : ja ? "タイムアウト" : "Timeout"];
}

export const compensationCopy = {
  ja: {
    keyPoint: "複数のサービスにまたがる操作は、途中で失敗してもロールバックできません。補償トランザクションは、完了した操作だけを、逆順に、再試行しても安全な（冪等な）打ち消し操作で戻します。メールのように取り消せない操作は、訂正の操作で意味的に打ち消します。",
    failAt: "失敗する予約",
    failAtOptions: {
      hotel: ["ホテルが失敗する", "完了しているのはフライトだけです。取り消す対象は1つです。"],
      car: ["レンタカーが失敗する", "フライト・ホテル・確認メールが完了済みです。確認メールは取り消せません。"],
    },
    fault: "取消 API の一時的な失敗の種類",
    faultOptions: {
      rejected: ["要求が届かない", "フライトの取消要求がサービスに届かず、何も起きません。"],
      lost: ["応答だけが失われる", "取消は反映されたが、応答が届きません。再送すると同じ取消がもう一度届きます。"],
    },
    failures: "フライト取消が失敗する回数",
    retryLimit: "補償の再試行上限（回）",
    settingsHelp: "失敗回数と種類はフライトの取消呼び出しだけに適用され、両方のレーンで同じです。再試行上限は補償トランザクション側にだけ効きます。",
    scriptTitle: "補償の流れ（補償トランザクション側）",
    scriptHelp: "予約は2つのレーンで同じように進みます。失敗後、補償トランザクションは完了済みの操作だけを逆順に戻し、再試行も1ステップずつ数えます。",
    script: (action, lane) => {
      if (action.kind === "idle") return "—";
      const name = names.ja[action.step];
      if (action.kind === "forward") return `${name}${action.ok ? "" : "（失敗）"}`;
      const retry = lane === "safe" && action.attempt > 1 ? ` ${action.attempt}回目` : "";
      return `補償: ${name}${retry}${action.result === "done" ? "" : action.result === "retry" ? "（失敗→再試行）" : "（失敗）"}`;
    },
    naive: "単純な取り消し",
    naiveHint: "予約順に1回ずつ取り消し、エラーが出たらそこで中断する",
    safe: "補償トランザクション",
    safeHint: "完了済みの操作を逆順に補償し、冪等に再試行し、取り消せないものは訂正で打ち消す",
    stepName: names.ja,
    stepService: { flight: "航空会社 API", hotel: "ホテル API", email: "メール送信", car: "レンタカー API" },
    driver: {
      naive: ["旅行予約 API", "失敗時の方針は「順に取り消す」だけ。記録も再試行もない"],
      safe: ["補償コーディネーター", "完了した操作を覚え、逆順に補償する。再試行し、上限後はアラートを出す"],
    },
    trafficLegend: "黄: 要求 → サービス / 緑: 成功応答 / 赤: 失敗応答。途中で消える球は失われた要求または応答です。番号は下のサービスに対応します。",
    status: (step, status) => statusLabels.ja[step === "email" ? "email" : "default"][status],
    calls: (calls, effects) => `呼び出し ${calls} · 反映 ${effects}`,
    wire: (lane, action, limit) => wire(lane, action, limit, "ja"),
    message: (lane, action, config, state) => {
      if (!action) return "未実行";
      if (action.kind === "idle") return leftovers(state).length > 0 || state.alert ? "処理は止まったまま。残った操作を戻す人はいない。" : "補償は完了している。";
      const name = names.ja[action.step];
      if (action.kind === "forward") return action.ok ? `コーディネーター → ${name}: 成功。` : `コーディネーター → ${name}: 失敗。ここまでに完了した操作を打ち消す必要がある。`;
      if (lane === "naive") {
        if (action.step === "email") return "送信済みのメールは取り消せない。エラーになり、取り消し処理はここで中断。";
        if (action.result === "done") return `${name}を1回だけ取り消し、成功した。`;
        return action.applied
          ? `${name}の取消は反映されたが、応答が失われた。成否が分からないまま再試行せず中断。残りの取り消しは実行されない。`
          : `${name}の取消が一時的に失敗。再試行せず中断。残りの取り消しは実行されない。`;
      }
      const id = compensationId(action.step);
      if (action.step === "email") return "送信済みメールは取り消せないため、取消を知らせる訂正メールを送って意味的に打ち消した。";
      if (action.result === "done") return action.duplicate
        ? `同じ補償 ID ${id} の再送。すでに取消済みなので何もせず成功を返した（二重取消なし）。`
        : `${name}の取消に成功（補償 ID ${id}）。`;
      if (action.result === "gave-up") return `再試行の上限（${config.retryLimit}回）に達した。補償を止めてアラートを出し、人手の確認へ回す。`;
      return action.duplicate ? `取消済みのため何も起きないが、応答はまた失われた。同じ補償 ID ${id} で再試行する（${action.attempt}/${config.retryLimit}）。`
        : action.applied ? `取消は反映されたが応答が失われた。同じ補償 ID ${id} で再試行する（${action.attempt}/${config.retryLimit}）。`
        : `一時的な失敗で要求が届かなかった。同じ補償 ID ${id} で再試行する（${action.attempt}/${config.retryLimit}）。`;
    },
    leftovers: "取り消されず残った操作",
    callsMetric: "補償の呼び出し",
    effectsMetric: "実際に反映",
    verdict: (verdict, lane) => verdict === "running" ? (lane.last ? "進行中" : "未実行")
      : verdict === "settled" ? "整合: 完了した操作はすべて打ち消された。"
      : lane.alert ? "未解決: 補償が上限で止まり、人手の確認が必要。"
      : `未解決: ${list("ja", leftovers(lane))}が取り消されずに残っている。`,
    summary: state => state.step === 0 ? "未開始。"
      : `ステップ ${state.step}。残った操作は、単純な取り消し ${leftovers(state.naive).length} 件、補償トランザクション ${leftovers(state.safe).length} 件。`,
    observationTitle: "観察",
    observation: (state, config) => observation("ja", state, config),
  },
  en: {
    keyPoint: "An operation that spans several services cannot be rolled back when it fails midway. A compensating transaction undoes only the completed operations, in reverse order, with undo operations that are safe to retry (idempotent). For operations that cannot be undone, such as a sent email, a correcting operation counteracts them semantically.",
    failAt: "Booking that fails",
    failAtOptions: {
      hotel: ["Hotel fails", "Only the flight is complete, so there is one thing to undo."],
      car: ["Car rental fails", "The flight, hotel, and itinerary email are complete. The email cannot be unsent."],
    },
    fault: "Kind of transient failure in the cancel API",
    faultOptions: {
      rejected: ["Request never arrives", "The flight cancel request does not reach the service, so nothing happens."],
      lost: ["Only the reply is lost", "The cancellation is applied, but the reply never arrives. A resend delivers the same cancellation again."],
    },
    failures: "Failed flight-cancel calls",
    retryLimit: "Compensation retry limit (attempts)",
    settingsHelp: "The failure count and kind apply only to the flight cancel call and are identical in both lanes. The retry limit affects only the compensating-transaction lane.",
    scriptTitle: "Compensation flow (compensating-transaction lane)",
    scriptHelp: "Bookings run identically in both lanes. After the failure, the compensating transaction undoes only the completed operations in reverse order, and each retry counts as a step.",
    script: (action, lane) => {
      if (action.kind === "idle") return "—";
      const name = names.en[action.step];
      if (action.kind === "forward") return `${name}${action.ok ? "" : " (fails)"}`;
      const retry = lane === "safe" && action.attempt > 1 ? ` attempt ${action.attempt}` : "";
      return `Compensate: ${name}${retry}${action.result === "done" ? "" : action.result === "retry" ? " (fails, retry)" : " (fails)"}`;
    },
    naive: "Naive undo",
    naiveHint: "Cancels in booking order, one attempt each, and stops at the first error",
    safe: "Compensating transaction",
    safeHint: "Compensates completed operations in reverse, retries idempotently, and corrects what cannot be undone",
    stepName: names.en,
    stepService: { flight: "Airline API", hotel: "Hotel API", email: "Email sending", car: "Car rental API" },
    driver: {
      naive: ["Trip booking API", "Its only failure policy is to cancel in order. No record, no retry"],
      safe: ["Compensation coordinator", "Remembers completed operations and compensates in reverse. Retries, then alerts at the limit"],
    },
    trafficLegend: "Yellow: request → service / green: successful reply / red: failed reply. A packet disappearing midway is a lost request or reply. Numbers match the services below.",
    status: (step, status) => statusLabels.en[step === "email" ? "email" : "default"][status],
    calls: (calls, effects) => `calls ${calls} · applied ${effects}`,
    wire: (lane, action, limit) => wire(lane, action, limit, "en"),
    message: (lane, action, config, state) => {
      if (!action) return "Not run";
      if (action.kind === "idle") return leftovers(state).length > 0 || state.alert ? "Processing has stopped. Nobody undoes what is left." : "Compensation is complete.";
      const name = names.en[action.step];
      if (action.kind === "forward") return action.ok ? `Coordinator → ${name}: succeeds.` : `Coordinator → ${name}: fails. The operations completed so far must now be counteracted.`;
      if (lane === "naive") {
        if (action.step === "email") return "A sent email cannot be unsent. It errors, and the undo stops here.";
        if (action.result === "done") return `Cancelled ${name.toLowerCase()} with a single attempt. It succeeded.`;
        return action.applied
          ? `The ${name.toLowerCase()} cancellation was applied, but the reply was lost. Without knowing, it stops instead of retrying, and the remaining undo steps never run.`
          : `The ${name.toLowerCase()} cancellation failed transiently. It stops instead of retrying, and the remaining undo steps never run.`;
      }
      const id = compensationId(action.step);
      if (action.step === "email") return "A sent email cannot be unsent, so a correction email announces the cancellation and counteracts it semantically.";
      if (action.result === "done") return action.duplicate
        ? `Resend with the same compensation id ${id}. It was already cancelled, so nothing happens and success is returned (no double cancellation).`
        : `${name} cancelled (compensation id ${id}).`;
      if (action.result === "gave-up") return `Retry limit (${config.retryLimit}) reached. Compensation stops, raises an alert, and hands over to a person.`;
      return action.duplicate ? `Already cancelled, so nothing happens, but the reply is lost again. Retrying with the same compensation id ${id} (${action.attempt}/${config.retryLimit}).`
        : action.applied ? `The cancellation was applied but the reply was lost. Retrying with the same compensation id ${id} (${action.attempt}/${config.retryLimit}).`
        : `A transient failure: the request never arrived. Retrying with the same compensation id ${id} (${action.attempt}/${config.retryLimit}).`;
    },
    leftovers: "Operations left uncancelled",
    callsMetric: "Compensation calls",
    effectsMetric: "Actually applied",
    verdict: (verdict, lane) => verdict === "running" ? (lane.last ? "In progress" : "Not run")
      : verdict === "settled" ? "Consistent: every completed operation was counteracted."
      : lane.alert ? "Unresolved: compensation stopped at its limit and needs a person."
      : `Unresolved: ${list("en", leftovers(lane))} stay uncancelled.`,
    summary: state => state.step === 0 ? "Not started."
      : `Step ${state.step}. Operations left over: ${leftovers(state.naive).length} with naive undo, ${leftovers(state.safe).length} with a compensating transaction.`,
    observationTitle: "What to notice",
    observation: (state, config) => observation("en", state, config),
  },
} satisfies Record<Language, CompensationText>;

function observation(language: Language, state: CompensationState, config: CompensationConfig): string {
  const ja = language === "ja";
  const forwardCount = scriptFor("safe", config).findIndex(action => action.kind === "undo");
  if (state.step === 0) return ja ? "「1ステップ」または「再生」で、同じ予約を両方のレーンに流します。" : "Use Next step or Play to send the same bookings through both lanes.";
  if (state.step < forwardCount) return ja ? "ここまでは両レーンとも同じ予約です。失敗する予約に注目してください。" : "Both lanes book identically so far. Watch the booking that fails.";
  if (state.step < state.total) return ja
    ? "失敗後は、レーンごとに取り消し方が分かれます。右側は完了済みの操作だけを逆順に戻し、一時的な失敗は同じ補償 ID で再試行します。"
    : "After the failure the lanes diverge. The right lane undoes only completed operations in reverse and retries transient failures with the same compensation id.";
  const left = leftovers(state.naive);
  const { calls, effects } = totals(state.safe);
  const flightRetried = state.safe.items[flaky].calls > 1;
  const naive = left.length > 0
    ? (ja ? `${list(language, left)}が取り消されずに残りました` : `${list(language, left)} stayed uncancelled`)
    : (ja ? "すべて取り消せました（失敗が起きない限り、この方法でも足ります）" : "everything was cancelled (this suffices as long as nothing goes wrong)");
  const safe = state.safe.alert
    ? (ja ? "再試行の上限で止まり、アラートを出しました。補償も失敗し得るので、上限後の対応（人手の確認など）が必要です。" : "stopped at the retry limit and raised an alert. Compensation can fail too, so something must handle it after the limit, such as a person.")
    : (ja
      ? `完了済みの操作を逆順に戻しました。${state.safe.items.email.status === "corrected" ? "送信済みのメールは訂正メールで意味的に打ち消しました。" : ""}${flightRetried ? `一時的な失敗は同じ補償 ID の再試行で乗り切り、呼び出し ${calls} 回のうち実際に反映されたのは ${effects} 回でした。` : ""}`
      : `undid the completed operations in reverse. ${state.safe.items.email.status === "corrected" ? "The sent email was counteracted semantically with a correction email. " : ""}${flightRetried ? `Transient failures were absorbed by retrying with the same compensation id; ${effects} of ${calls} calls took effect. ` : ""}`.trim());
  return ja ? `単純な取り消し: ${naive}。補償トランザクション: ${safe}` : `Naive undo: ${naive}. Compensating transaction: ${safe}`;
}
