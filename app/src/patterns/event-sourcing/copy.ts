import type { Language } from "../../app/language";
import type { DomainEvent, EventSourcingState, Operation, OverwriteOutcome, Replay, Scenario, SourcedOutcome } from "./model";
import { replayedCount } from "./model";

export type EventSourcingText = {
  scenario: string;
  scenarios: Record<Scenario, [name: string, description: string]>;
  keyPoint: string;
  sceneLegend: string;
  snapshotEvery: string;
  scriptTitle: string;
  scriptHelp: (snapshotEvery: number) => string;
  overwrite: string;
  overwriteHint: string;
  sourced: string;
  sourcedHint: string;
  client: string;
  clientRole: string;
  row: string;
  rowRole: string;
  log: string;
  logRole: string;
  derived: string;
  derivedRole: string;
  noHistory: string;
  noHistoryRole: string;
  balance: (balance: number) => string;
  derivedValue: (outcome: SourcedOutcome | undefined, balance: number) => string;
  previous: (before: number) => string;
  emptyLog: string;
  event: (event: DomainEvent) => string;
  snapshot: (seq: number, balance: number) => string;
  replayRange: (replay: Replay | null) => string;
  operation: (operation: Operation) => string;
  idle: string;
  overwriteResult: (outcome: OverwriteOutcome, operation: Operation) => string;
  sourcedResult: (outcome: SourcedOutcome) => string;
  historyKept: string;
  questionsAnswered: string;
  replayedEvents: string;
  observationTitle: string;
  summary: (state: EventSourcingState) => string;
  observation: (state: EventSourcingState, scenario: Scenario) => string;
};

const sign = (value: number) => value > 0 ? `+${value}` : `−${-value}`;

export const eventSourcingCopy: Record<Language, EventSourcingText> = {
  ja: {
    scenario: "シナリオ",
    scenarios: {
      timeTravel: ["過去の時点の残高を知る", "入金と出金を4回行ったあと、「変更 #2 の直後の残高は?」と尋ねます。上書きでは答えを失っていますが、イベントログなら先頭から再生して求められます。"],
      correction: ["間違いを訂正する", "500 を入金してしまった間違いを、打ち消しのイベントで訂正します。上書きでは「間違いがあった」事実ごと消えますが、イベントログには間違いも訂正も残ります。"],
      newView: ["後から新しい集計を作る", "出金の累計が必要になったとします。上書きでは過去の出金を数えられませんが、イベントログを最初から再生すれば新しい集計を作れます。"],
      snapshot: ["スナップショットで再生を短くする", "イベントが増えると、残高を求めるたびに再生する件数が増えます。「スナップショット間隔」を 0（なし）、4、2 と変えて、再生件数を比べてください。"],
    },
    keyPoint: "現在の値を上書きすると、過去の値は失われます。イベントソーシングは、起きた変更を追記専用のログに残し、現在の状態や過去の時点の状態をイベントの再生で求めます。その代わり、状態を得るには再生が必要で、ログが長くなるとスナップショットで再生を短くします。",
    sceneLegend: "実線は操作とイベントの流れ、点線は結果の返却です。黄色は操作、緑はイベントと成功、橙色はスナップショット、赤は回答不能を示します。動きを減らす設定では結果を静止表示します。",
    snapshotEvery: "スナップショット間隔（イベント数。0 = なし）",
    scriptTitle: "操作の流れ",
    scriptHelp: snapshotEvery => snapshotEvery > 0
      ? `1ステップが1回の操作です。イベント ${snapshotEvery} 件ごとにスナップショットを保存します。`
      : "1ステップが1回の操作です。スナップショットは保存しません。",
    overwrite: "現在の状態を上書き",
    overwriteHint: "残高の1行だけを更新し、前の値は残さない",
    sourced: "イベントソーシング",
    sourcedHint: "変更を追記し、状態はイベントの再生で求める",
    client: "クライアント",
    clientRole: "変更や質問を送る",
    row: "口座の行（現在の状態だけ）",
    rowRole: "更新のたびに値を置き換える",
    log: "イベントログ（追記専用）",
    logRole: "起きた変更を順番どおりに保存する正本",
    derived: "現在の状態・過去の状態",
    derivedRole: "イベントの再生で求める（スナップショットから開始できる）",
    noHistory: "過去の状態",
    noHistoryRole: "保存していないため、再現できない",
    balance: balance => `残高: ${balance}`,
    derivedValue: (outcome, balance) => outcome?.kind === "answered" ? `変更 #${outcome.seq} 直後の残高: ${outcome.balance}`
      : outcome?.kind === "rebuilt" ? `出金の累計: ${outcome.totalWithdrawn}` : `現在の残高: ${balance}`,
    previous: before => `前の値: ${before}（上書きされて消えた）`,
    emptyLog: "イベントはまだありません",
    event: event => `#${event.seq} ${event.type === "deposited" ? "入金" : event.type === "withdrawn" ? "出金" : `訂正（#${event.reverses} を打ち消し）`} ${sign(event.delta)}`,
    snapshot: (seq, balance) => `スナップショット @#${seq}: ${balance}`,
    replayRange: replay => replay === null ? "再生なし" : replayedCount(replay) === 0
      ? `再生するイベント: 0 件${replay.from > 0 ? `（スナップショット @#${replay.from} から開始）` : ""}`
      : `再生するイベント: #${replay.from + 1}〜#${replay.to}（${replayedCount(replay)} 件${replay.from > 0 ? `、スナップショット @#${replay.from} から開始` : ""}）`,
    operation: operation => {
      switch (operation.kind) {
        case "deposit": return `入金 ${operation.amount}`;
        case "withdraw": return `出金 ${operation.amount}`;
        case "correct": return `訂正: #${operation.reverses} を打ち消す`;
        case "asOf": return `質問: 変更 #${operation.seq} の直後の残高は?`;
        case "rebuild": return "質問: 出金の累計は?（後から必要になった集計）";
      }
    },
    idle: "未実行",
    overwriteResult: (outcome, operation) => outcome.kind === "updated"
      ? `残高 ${outcome.before} → ${outcome.after}。前の値と理由は残りません。`
      : `答えられません。${operation.kind === "asOf" ? "過去の残高を" : "過去の出金を"}保存していないためです。`,
    sourcedResult: outcome => {
      if (outcome.kind === "appended") return `イベント #${outcome.event.seq} を追加${outcome.snapshot ? "し、スナップショットを保存" : ""}。`;
      if (outcome.kind === "answered") return `変更 #${outcome.seq} の直後の残高は ${outcome.balance}。${replayedCount(outcome.replay)} 件の再生で求めました。`;
      return `出金の累計は ${outcome.totalWithdrawn}。全 ${replayedCount(outcome.replay)} 件を再生して作りました。`;
    },
    historyKept: "残っている変更履歴（件）",
    questionsAnswered: "過去への質問に回答",
    replayedEvents: "再生したイベント（累計）",
    observationTitle: "観察",
    summary: ({ step, last }) => last
      ? `ステップ ${step}。「${eventSourcingCopy.ja.operation(last.operation)}」を両方のレーンに送りました。`
      : "未開始。",
    observation: ({ step, total, asked, replayed }, scenario) => {
      if (step === 0) return "「1ステップ」または「再生」で、同じ操作を両方のレーンに送ります。";
      const done = step >= total;
      const base = `過去への質問 ${asked} 件のうち、答えられたのは 上書き 0 件、イベントソーシング ${asked} 件。`;
      if (scenario === "timeTravel") return `${base}${done ? "上書きは更新と同時に過去を捨てています。イベントは書き換えず追記するだけなので、どの時点でも再現できます。" : ""}`;
      if (scenario === "correction") return `${base}${done ? "イベントは書き換えません。訂正も新しいイベントとして追記するので、間違いと訂正の両方が監査の記録に残ります。" : ""}`;
      if (scenario === "newView") return `${base}${done ? "後から必要になった集計も、ログを再生すれば作れます。" : ""}`;
      return `再生したイベントは累計 ${replayed} 件。${done ? "スナップショットがあると、残高を求めるときの再生は直近の区間だけで済みます。逆に、間隔を空けるほど再生は増えます。上書きは再生が不要です。" : ""}`;
    },
  },
  en: {
    scenario: "Scenario",
    scenarios: {
      timeTravel: ["Find the balance at a past point", "After four deposits and withdrawals, ask: what was the balance right after change #2? Overwriting has lost the answer; the event log can replay from the start to find it."],
      correction: ["Correct a mistake", "A deposit of 500 was a mistake. Correct it with a compensating event. Overwriting erases the fact that a mistake happened; the event log keeps both the mistake and the correction."],
      newView: ["Build a new aggregate later", "Suppose you now need total withdrawals. Overwriting cannot count past withdrawals; replaying the event log from the start can build the new aggregate."],
      snapshot: ["Shorten replay with snapshots", "As events accumulate, each balance lookup replays more of them. Change the snapshot interval to 0 (off), 4 and 2 and compare how many events are replayed."],
    },
    keyPoint: "Overwriting the current value loses the past. Event sourcing records each change in an append-only log and derives the current state, or the state at any past point, by replaying events. In exchange, getting a state requires replay, which snapshots shorten as the log grows.",
    sceneLegend: "Solid lines carry operations and events; dashed lines return results. Yellow means an operation, green an event or success, orange a snapshot, and red an unavailable answer. With reduced motion, results remain visible without animation.",
    snapshotEvery: "Snapshot interval (events; 0 = off)",
    scriptTitle: "Operation script",
    scriptHelp: snapshotEvery => snapshotEvery > 0
      ? `Each step is one operation. A snapshot is saved every ${snapshotEvery} events.`
      : "Each step is one operation. No snapshots are saved.",
    overwrite: "Overwrite current state",
    overwriteHint: "Update a single balance row and keep no earlier value",
    sourced: "Event sourcing",
    sourcedHint: "Append changes and derive state by replaying events",
    client: "Client",
    clientRole: "Sends changes and questions",
    row: "Account row (current state only)",
    rowRole: "Replaces the value on every update",
    log: "Event log (append-only)",
    logRole: "Source of truth that keeps every change in order",
    derived: "Current and past state",
    derivedRole: "Derived by replaying events (can start from a snapshot)",
    noHistory: "Past states",
    noHistoryRole: "Not stored, so they cannot be reproduced",
    balance: balance => `Balance: ${balance}`,
    derivedValue: (outcome, balance) => outcome?.kind === "answered" ? `Balance right after change #${outcome.seq}: ${outcome.balance}`
      : outcome?.kind === "rebuilt" ? `Total withdrawn: ${outcome.totalWithdrawn}` : `Current balance: ${balance}`,
    previous: before => `Previous value: ${before} (overwritten and gone)`,
    emptyLog: "No events yet",
    event: event => `#${event.seq} ${event.type === "deposited" ? "Deposited" : event.type === "withdrawn" ? "Withdrawn" : `Corrected (reverses #${event.reverses})`} ${sign(event.delta)}`,
    snapshot: (seq, balance) => `Snapshot @#${seq}: ${balance}`,
    replayRange: replay => replay === null ? "No replay" : replayedCount(replay) === 0
      ? `Events replayed: 0${replay.from > 0 ? ` (starting from snapshot @#${replay.from})` : ""}`
      : `Events replayed: #${replay.from + 1} to #${replay.to} (${replayedCount(replay)}${replay.from > 0 ? `, starting from snapshot @#${replay.from}` : ""})`,
    operation: operation => {
      switch (operation.kind) {
        case "deposit": return `Deposit ${operation.amount}`;
        case "withdraw": return `Withdraw ${operation.amount}`;
        case "correct": return `Correct: reverse #${operation.reverses}`;
        case "asOf": return `Question: balance right after change #${operation.seq}?`;
        case "rebuild": return "Question: total withdrawn? (an aggregate needed later)";
      }
    },
    idle: "Not run",
    overwriteResult: (outcome, operation) => outcome.kind === "updated"
      ? `Balance ${outcome.before} → ${outcome.after}. The previous value and the reason are not kept.`
      : `Cannot answer: ${operation.kind === "asOf" ? "past balances" : "past withdrawals"} were not stored.`,
    sourcedResult: outcome => {
      if (outcome.kind === "appended") return `Appended event #${outcome.event.seq}${outcome.snapshot ? " and saved a snapshot" : ""}.`;
      if (outcome.kind === "answered") return `Balance right after change #${outcome.seq} is ${outcome.balance}, found by replaying ${replayedCount(outcome.replay)} events.`;
      return `Total withdrawn is ${outcome.totalWithdrawn}, built by replaying all ${replayedCount(outcome.replay)} events.`;
    },
    historyKept: "Changes still on record",
    questionsAnswered: "Past questions answered",
    replayedEvents: "Events replayed (total)",
    observationTitle: "What to notice",
    summary: ({ step, last }) => last
      ? `Step ${step}. Sent "${eventSourcingCopy.en.operation(last.operation)}" to both lanes.`
      : "Not started.",
    observation: ({ step, total, asked, replayed }, scenario) => {
      if (step === 0) return "Use Next step or Play to send the same operation to both lanes.";
      const done = step >= total;
      const base = `Of ${asked} questions about the past, overwriting answered 0 and event sourcing answered ${asked}. `;
      if (scenario === "timeTravel") return `${base}${done ? "Overwriting discards the past with each update. Events are only appended, never rewritten, so any point in time can be reproduced." : ""}`;
      if (scenario === "correction") return `${base}${done ? "Events are never edited. The correction is appended as a new event, so both the mistake and the correction stay on the audit record." : ""}`;
      if (scenario === "newView") return `${base}${done ? "An aggregate you only needed later can still be built by replaying the log." : ""}`;
      return `Events replayed so far: ${replayed}. ${done ? "With snapshots, a balance lookup replays only the recent stretch. The wider the interval, the more is replayed. Overwriting needs no replay." : ""}`;
    },
  },
};
