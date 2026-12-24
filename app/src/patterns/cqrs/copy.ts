import type { Language } from "../../app/language";
import type { Arrival, CqrsState, Lane, Scenario } from "./model";

export type CqrsText = {
  scenario: string;
  scenarios: Record<Scenario, [name: string, description: string]>;
  keyPoint: string;
  lag: string;
  capacity: string;
  scriptTitle: string;
  scriptHelp: (capacity: number, lag: number) => string;
  scriptItem: (arrival: Arrival) => string;
  single: string;
  singleHint: string;
  split: string;
  splitHint: string;
  clients: string;
  clientsRole: string;
  singleNode: string;
  singleRole: string;
  writeNode: string;
  writeRole: string;
  readNode: string;
  readRole: string;
  writeArriving: (writes: number) => string;
  readArriving: (reads: number) => string;
  version: (lane: Lane) => string;
  readVersion: (lane: Lane) => string;
  behindBadge: (behind: number) => string;
  waiting: (commands: number, queries: number) => string;
  projection: (lane: Lane, lag: number) => string;
  projectionLabel: string;
  trafficLegend: string;
  commandLabel: string;
  queryLabel: string;
  sharedLabel: string;
  idle: string;
  result: (lane: Lane) => string;
  longestQueryWait: string;
  longestCommandWait: string;
  peakWaiting: string;
  staleAnswers: string;
  mostBehind: string;
  observationTitle: string;
  summary: (state: CqrsState) => string;
  observation: (state: CqrsState, scenario: Scenario) => string;
};

export const cqrsCopy = {
  ja: {
    scenario: "シナリオ",
    scenarios: {
      readHeavy: ["読み取りが多い負荷", "毎ステップ、クエリ4件とコマンド1件が届きます。合計は1ストアの処理能力を超えるため、1モデルではクエリが列に並びます。分離すると、それぞれのストアは余裕があります。"],
      writeBurst: ["書き込みの急増", "ステップ2でコマンドが5件に増えます。1モデルではクエリも同じ列で待たされます。分離すると、クエリは読み取りモデルから応答を続け、待つのはコマンドだけです。"],
      readAfterWrite: ["書き込み直後の読み取り", "処理能力には余裕があります。コマンドの変更が読み取りモデルへ反映されるまでの間、クエリが古い版を返すことを確認します。「射影の遅延」を変えてみてください。"],
    },
    keyPoint: "1つのモデルでは、コマンド（更新）とクエリ（参照）が同じストアと同じスキーマを取り合います。CQRS は両者を分け、クエリを別の読み取りモデルへ向けます。その代わり、読み取りモデルは非同期に更新されるため、少し古い値を返すことがあります。",
    lag: "射影の遅延（ステップ）",
    capacity: "1ストアの処理能力（件/ステップ）",
    scriptTitle: "届く要求",
    scriptHelp: (capacity, lag) => `各ステップで届くクエリ（参照）とコマンド（更新）の件数です。各ストアは1ステップに ${capacity} 件まで処理します。変更は書き込み側で確定した ${lag} ステップ後に読み取りモデルへ反映されます。`,
    scriptItem: ({ reads, writes }) => `クエリ ${reads} · コマンド ${writes}`,
    single: "1つのモデル",
    singleHint: "コマンドもクエリも同じストアで処理する",
    split: "CQRS",
    splitHint: "コマンド側とクエリ側を分け、読み取りモデルへ非同期に反映する",
    clients: "クライアント",
    clientsRole: "更新と参照を要求する",
    singleNode: "共有モデル（1つのストア）",
    singleRole: "コマンドとクエリの両方を処理する",
    writeNode: "コマンド側（書き込みモデル）",
    writeRole: "更新を検証して確定する正本",
    readNode: "クエリ側（読み取りモデル）",
    readRole: "参照に向けた複製。非同期に更新される",
    writeArriving: writes => `コマンド ${writes} 件が到着`,
    readArriving: reads => `クエリ ${reads} 件が到着`,
    version: ({ committed }) => `確定した最新の版: v${committed}`,
    readVersion: ({ visible }) => `返せる版: v${visible}`,
    behindBadge: behind => `最新より ${behind} 版遅れ`,
    waiting: (commands, queries) => `待機中: コマンド ${commands} 件 · クエリ ${queries} 件`,
    projection: ({ pending, tick }, lag) => `射影（非同期・遅延 ${lag} ステップ）: 未反映の変更 ${pending.length} 件${tick.projected > 0 ? ` · 今回 ${tick.projected} 件を反映` : ""}`,
    projectionLabel: "書き込み → 読み取り",
    commandLabel: "書き込みモデル",
    queryLabel: "読み取りモデル",
    sharedLabel: "共有モデル",
    trafficLegend: "実線: コマンド（橙）・クエリ（青）／破線: 応答（緑、古い版は橙）・射影（紫）。丸の数字は件数。動きが無効な場合も下の結果で確認できます。",
    idle: "未実行",
    result: ({ tick }) => `処理済み: クエリ ${tick.doneReads} 件${tick.staleReads > 0 ? `（古い版 ${tick.staleReads} 件）` : ""} · コマンド ${tick.doneWrites} 件`,
    longestQueryWait: "クエリの最長待ち（ステップ）",
    longestCommandWait: "コマンドの最長待ち（ステップ）",
    peakWaiting: "待機の最大件数",
    staleAnswers: "古い版を返したクエリ",
    mostBehind: "最大の遅れ（版）",
    observationTitle: "観察",
    summary: ({ step, single, split }) => step === 0 ? "未開始。"
      : `ステップ ${step}。待機中の要求は、1つのモデルで ${single.queue.length} 件、CQRS で ${split.queue.length + split.readQueue.length} 件。`,
    observation: ({ step, total, single, split }, scenario) => {
      if (step === 0) return "「1ステップ」または「再生」で、同じ要求を両方のレーンに送ります。";
      const done = step >= total;
      if (scenario === "readHeavy") {
        return `待機の最大件数は、1つのモデルで ${single.metrics.peakWaiting} 件、CQRS で ${split.metrics.peakWaiting} 件。${done ? `分離しても読み取りモデルの更新は遅れ、古い版を返したクエリが ${split.metrics.stale} 件ありました。負荷の分離と引き換えに、鮮度を手放しています。` : ""}`;
      }
      if (scenario === "writeBurst") {
        return `クエリの最長待ちは、1つのモデルで ${single.metrics.readWait} ステップ、CQRS で ${split.metrics.readWait} ステップ。${done ? `CQRS で待ったのはコマンドだけです（最長 ${split.metrics.writeWait} ステップ）。ただし古い版を返したクエリが ${split.metrics.stale} 件ありました。` : ""}`;
      }
      return `古い版を返したクエリは、1つのモデルで ${single.metrics.stale} 件、CQRS で ${split.metrics.stale} 件。最大の遅れは ${split.metrics.behind} 版です。${done ? "遅延を短くすると古い値は減りますが、ゼロにはなりません。書き込んだ直後の画面では、その本人の変更を別の方法で見せる設計も必要です。" : ""}`;
    },
  },
  en: {
    scenario: "Scenario",
    scenarios: {
      readHeavy: ["Read-heavy load", "Each step brings 4 queries and 1 command. Together they exceed what one store can handle, so with a single model queries queue up. After the split, each store has headroom."],
      writeBurst: ["Write burst", "Commands jump to 5 at step 2. With a single model, queries wait in the same queue. After the split, queries keep being answered from the read model and only commands wait."],
      readAfterWrite: ["Reading right after a write", "Capacity is not an issue. Watch queries return an older version until the change reaches the read model. Try changing the projection lag."],
    },
    keyPoint: "With one model, commands (updates) and queries (reads) compete for the same store and schema. CQRS separates them and sends queries to a read model. In exchange, the read model is updated asynchronously, so it can briefly return older values.",
    lag: "Projection lag (steps)",
    capacity: "Capacity per store (requests/step)",
    scriptTitle: "Incoming requests",
    scriptHelp: (capacity, lag) => `Queries (reads) and commands (updates) that arrive at each step. Each store handles up to ${capacity} requests per step. A change reaches the read model ${lag} steps after the write side commits it.`,
    scriptItem: ({ reads, writes }) => `${reads} queries · ${writes} commands`,
    single: "One model",
    singleHint: "One store handles both commands and queries",
    split: "CQRS",
    splitHint: "Separate command and query sides; the read model is updated asynchronously",
    clients: "Clients",
    clientsRole: "Request updates and reads",
    singleNode: "Shared model (one store)",
    singleRole: "Handles both commands and queries",
    writeNode: "Command side (write model)",
    writeRole: "Source of truth that validates and commits changes",
    readNode: "Query side (read model)",
    readRole: "Copy shaped for reads, updated asynchronously",
    writeArriving: writes => `${writes} commands arrive`,
    readArriving: reads => `${reads} queries arrive`,
    version: ({ committed }) => `Latest committed version: v${committed}`,
    readVersion: ({ visible }) => `Version it can return: v${visible}`,
    behindBadge: behind => `${behind} ${behind === 1 ? "version" : "versions"} behind`,
    waiting: (commands, queries) => `Waiting: ${commands} commands · ${queries} queries`,
    projection: ({ pending, tick }, lag) => `Projection (async, lag ${lag} steps): ${pending.length} changes not applied yet${tick.projected > 0 ? ` · applied ${tick.projected} now` : ""}`,
    projectionLabel: "Write → read",
    commandLabel: "Write model",
    queryLabel: "Read model",
    sharedLabel: "Shared model",
    trafficLegend: "Solid: commands (orange), queries (blue). Dashed: responses (green; orange when stale) and projection (purple). Circles show counts. Results remain available when motion is off.",
    idle: "Not run",
    result: ({ tick }) => `Done: ${tick.doneReads} queries${tick.staleReads > 0 ? ` (${tick.staleReads} older version)` : ""} · ${tick.doneWrites} commands`,
    longestQueryWait: "Longest query wait (steps)",
    longestCommandWait: "Longest command wait (steps)",
    peakWaiting: "Peak waiting requests",
    staleAnswers: "Queries that returned an older version",
    mostBehind: "Most versions behind",
    observationTitle: "What to notice",
    summary: ({ step, single, split }) => step === 0 ? "Not started."
      : `Step ${step}. Waiting requests: ${single.queue.length} with one model, ${split.queue.length + split.readQueue.length} with CQRS.`,
    observation: ({ step, total, single, split }, scenario) => {
      if (step === 0) return "Use Next step or Play to send the same requests to both lanes.";
      const done = step >= total;
      if (scenario === "readHeavy") {
        return `Peak waiting requests: ${single.metrics.peakWaiting} with one model, ${split.metrics.peakWaiting} with CQRS. ${done ? `Even after the split, the read model lagged: ${split.metrics.stale} queries returned an older version. You trade freshness for isolating the load.` : ""}`;
      }
      if (scenario === "writeBurst") {
        return `Longest query wait: ${single.metrics.readWait} steps with one model, ${split.metrics.readWait} with CQRS. ${done ? `With CQRS only commands waited (up to ${split.metrics.writeWait} steps), but ${split.metrics.stale} queries returned an older version.` : ""}`;
      }
      return `Queries that returned an older version: ${single.metrics.stale} with one model, ${split.metrics.stale} with CQRS. The read model was up to ${split.metrics.behind} versions behind. ${done ? "A shorter lag reduces stale values but never removes them. For the screen right after a write, you may also need another way to show the user's own change." : ""}`;
    },
  },
} satisfies Record<Language, CqrsText>;
