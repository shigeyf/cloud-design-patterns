import type { Language } from "../../app/language";
import type { IndexTableState, Operation, Outcome, Scenario } from "./model";
import { moveBatch } from "./model";

type Lane = "direct" | "guarded";

export type IndexTableText = {
  scenario: string;
  scenarios: Record<Scenario, [name: string, description: string]>;
  keyPoint: string;
  items: string;
  lag: string;
  scriptTitle: string;
  scriptHelp: (lag: number) => string;
  direct: string;
  directHint: string;
  guarded: string;
  guardedHint: string;
  app: string;
  appRole: string;
  index: string;
  indexRole: string;
  noIndex: string;
  data: string;
  dataRole: string;
  maintainer: string;
  trafficLegend: readonly [string, string, string, string];
  idle: string;
  readWork: string;
  writeWork: string;
  staleReads: string;
  workTitle: string;
  count: (count: number) => string;
  rows: (count: number) => string;
  observationTitle: string;
  operation: (operation: Operation, scenario: Scenario) => string;
  indexCall: (state: IndexTableState, scenario: Scenario) => string;
  dataCall: (state: IndexTableState, lane: Lane, scenario: Scenario) => string;
  dataMeta: (state: IndexTableState, scenario: Scenario) => string;
  indexMeta: (state: IndexTableState, scenario: Scenario) => string;
  staleBadge: (missing: number) => string;
  maintainerStatus: (state: IndexTableState, lane: Lane) => string;
  result: (outcome: Outcome, lane: Lane, scenario: Scenario) => string;
  summary: (state: IndexTableState) => string;
  observation: (state: IndexTableState, scenario: Scenario) => string;
};

const attribute = (scenario: Scenario) => scenario === "skew" ? 'status = "active"' : 'town = "Redmond"';
const pendingCount = ({ pending }: IndexTableState) => pending.reduce((sum, { delta }) => sum + delta, 0);
const nextDue = ({ pending }: IndexTableState) => Math.min(...pending.map(({ due }) => due));
const workGap = (state: IndexTableState) => state.direct.readWork - state.guarded.readWork;
const writeGap = (state: IndexTableState) => state.guarded.writeWork - state.direct.writeWork;

const formatJa = (count: number) => count.toLocaleString("ja-JP");
const formatEn = (count: number) => count.toLocaleString("en-US");

export const indexTableCopy = {
  ja: {
    scenario: "シナリオ",
    scenarios: {
      lookup: ["主キー以外の属性で検索する", "顧客を町（town）で5回検索します。索引がないと全件を走査します。索引があると、一致する顧客の主キーを引いてから、その顧客だけを取得します。"],
      growth: ["データが増える", "一括取り込みで件数が増えます。走査の処理は件数に比例して増えますが、索引では一致した分だけです。ただし書き込みでは索引も書くため、処理が増えます。"],
      lag: ["索引の反映が遅れる", "顧客の住所変更では、ソースへ書き込んだあとに索引が遅れて更新されます。その間の検索では、変更した顧客が結果に出ません。反映遅延を0にすると同時に更新されます。"],
      skew: ["ほとんどの項目が一致する値（向かない例）", "status = \"active\" のように、全体の80%が一致する値で検索します。索引エントリの読み取りと項目の取得が両方必要になり、全件走査より処理が増えます。"],
    },
    keyPoint: "主キー以外の属性で検索すると、全件を走査します。属性から主キーを引ける索引テーブルを別に持てば、一致した項目だけを読めます。その代わり、書き込みのたびに索引も更新し、反映が遅れると検索結果が古くなります。",
    items: "データ件数（千件）",
    lag: "索引の反映遅延（ステップ）",
    scriptTitle: "操作の流れ",
    scriptHelp: lag => lag === 0
      ? "1ステップが1回の操作です。住所変更では、索引をソースと同じステップで更新します。"
      : `1ステップが1回の操作です。住所変更のあと、索引には ${lag} ステップ後の終わりに反映されます。それまでの検索では結果に漏れが出ます。`,
    direct: "索引なし",
    directHint: "全パーティションを走査して絞り込む",
    guarded: "インデックステーブル",
    guardedHint: "索引で主キーを引いてから取得する",
    app: "アプリ",
    appRole: "顧客を検索・更新する",
    index: "索引テーブル",
    indexRole: "属性の値 → 主キー",
    noIndex: "索引なし",
    data: "データ（主キーで配置）",
    dataRole: "顧客の正本（主キー: 顧客ID）",
    maintainer: "索引の保守",
    trafficLegend: ["要求", "応答", "漏れのある応答", "索引の更新"],
    idle: "未実行",
    readWork: "読み取りの処理件数",
    writeWork: "書き込みの処理件数",
    staleReads: "漏れのある応答",
    workTitle: "このステップの処理量",
    count: formatJa,
    rows: count => `${formatJa(count)} 件`,
    observationTitle: "観察",
    operation: (operation, scenario) => operation === "query" ? `${attribute(scenario)} の顧客を検索`
      : operation === "move" ? `顧客 ${moveBatch} 件の町を Redmond に変更（索引は後で更新）` : "顧客を一括取り込み（索引も同時に作成）",
    indexCall: ({ last }, scenario) => {
      if (!last) return "—";
      const { guarded } = last;
      const parts: string[] = [];
      if (guarded.kind === "query") parts.push(`${attribute(scenario)} → ${formatJa(guarded.listed)} 件の主キー`);
      else if (guarded.deferred) parts.push("更新はまだ反映しない");
      else parts.push(`索引を ${formatJa(guarded.indexWrites)} 件更新`);
      if (last.applied !== null) parts.push(`遅れて ${formatJa(last.applied)} 件を反映`);
      return parts.join("、");
    },
    dataCall: ({ last }, lane, scenario) => {
      if (!last) return "—";
      const outcome = last[lane];
      if (outcome.kind === "write") return `${last.operation === "move" ? "UPDATE" : "INSERT"} ${formatJa(outcome.sourceWrites)} 件`;
      return lane === "direct"
        ? `全件を走査（${formatJa(outcome.work)} 件）して ${attribute(scenario)} で絞り込む`
        : `主キーで ${formatJa(outcome.listed)} 件を取得`;
    },
    dataMeta: ({ items, matches }, scenario) => `${formatJa(items)} 件 · ${attribute(scenario)}: ${formatJa(matches)} 件`,
    indexMeta: ({ indexMatches }, scenario) => `${attribute(scenario)}: ${formatJa(indexMatches)} 件`,
    staleBadge: missing => `古い（${formatJa(missing)} 件不足）`,
    maintainerStatus: (state, lane) => {
      if (lane === "direct") return "索引はありません。保守は不要ですが、毎回全件を走査します。";
      if (state.last?.applied != null) return `ソースの変更 ${formatJa(state.last.applied)} 件を索引に反映しました。`;
      if (state.pending.length > 0) return `未反映の変更が ${formatJa(pendingCount(state))} 件あります。ステップ ${nextDue(state)} の終わりに反映します。`;
      return "索引はソースに追いついています。";
    },
    result: (outcome, lane, scenario) => outcome.kind === "query"
      ? `${attribute(scenario)}: ${formatJa(outcome.listed)} 件を返却${outcome.stale ? `（実際は ${formatJa(outcome.actual)} 件）` : ""} · ${formatJa(outcome.work)} 件を処理${lane === "direct" ? "（全件走査）" : ""}${outcome.stale ? " · 漏れあり" : ""}`
      : `ソースに ${formatJa(outcome.sourceWrites)} 件を書き込み${outcome.indexWrites > 0 ? `、索引に ${formatJa(outcome.indexWrites)} 件${outcome.deferred ? "（反映は後で）" : ""}` : ""}`,
    summary: ({ step, last, direct, guarded }) => last
      ? `ステップ ${step}。読み取りの処理件数は、索引なし ${formatJa(direct.readWork)} 件、索引あり ${formatJa(guarded.readWork)} 件。`
      : "未開始。",
    observation: (state, scenario) => {
      const { step, total, guarded, direct } = state;
      if (step === 0) return "「1ステップ」または「再生」で、同じ操作を両方のレーンに送ります。";
      const gap = workGap(state);
      const write = writeGap(state);
      const base = `読み取りの処理件数は ${formatJa(direct.readWork)} 件に対し ${formatJa(guarded.readWork)} 件（${gap >= 0 ? `${formatJa(gap)} 件少ない` : `${formatJa(-gap)} 件多い`}）。書き込みは ${formatJa(direct.writeWork)} 件に対し ${formatJa(guarded.writeWork)} 件（${write >= 0 ? `${formatJa(write)} 件多い` : `${formatJa(-write)} 件少ない`}）。漏れのある応答: ${guarded.stale} 回。`;
      const done = step >= total;
      if (scenario === "growth") return `${base}${done ? "走査はデータ量に比例して重くなります。索引は読み取りを減らしますが、書き込みのたびに索引も更新します。" : ""}`;
      if (scenario === "lag") return `${base}${done ? "索引の更新が遅れる間、変更したばかりの項目は検索結果から漏れます。許容できる遅延を決め、遅延を監視します。" : ""}`;
      if (scenario === "skew") return `${base}${done ? "一致する項目が多い値では、索引を使うほうが多くの処理になります。絞り込める属性にだけ索引を作ります。" : ""}`;
      return `${base}${done ? "全件を走査せず、一致した項目だけを読めます。データが増えるほど差が広がります。" : ""}`;
    },
  },
  en: {
    scenario: "Scenario",
    scenarios: {
      lookup: ["Query by a non-key attribute", "Find customers by town five times. Without an index, every item is scanned. With one, the index returns the matching primary keys and only those customers are fetched."],
      growth: ["Data grows", "A bulk import adds items. The scan grows with the item count, while the index only reads what matches. Writes also update the index, so they cost more."],
      lag: ["The index lags behind", "After an address change, the index is updated later than the source. Queries in the meantime miss the changed customers. A lag of 0 updates the index at the same step."],
      skew: ["A value that most items match (a poor fit)", "Query by status = \"active\", which 80% of the items match. Both index entries and items must be read, which costs more than scanning everything."],
    },
    keyPoint: "Querying by a non-key attribute scans every item. A separate index table that maps the attribute to the primary key lets you read only the matching items. In exchange, every write must update the index too, and a lagging index returns incomplete results.",
    items: "Items (thousands)",
    lag: "Index update lag (steps)",
    scriptTitle: "Operation script",
    scriptHelp: lag => lag === 0
      ? "Each step is one operation. On an address change, the index is updated in the same step as the source."
      : `Each step is one operation. After an address change, the index catches up at the end of the step ${lag} steps later. Queries before then miss the change.`,
    direct: "Without an index",
    directHint: "Scan all partitions and filter",
    guarded: "Index Table",
    guardedHint: "Look up primary keys in the index, then fetch",
    app: "App",
    appRole: "Queries and updates customers",
    index: "Index table",
    indexRole: "Attribute value → primary key",
    noIndex: "No index",
    data: "Data (placed by primary key)",
    dataRole: "Customers, source of truth (key: customer ID)",
    maintainer: "Index maintenance",
    trafficLegend: ["Request", "Response", "Incomplete response", "Index update"],
    idle: "Not run",
    readWork: "Items processed by reads",
    writeWork: "Items processed by writes",
    staleReads: "Incomplete responses",
    workTitle: "Work in this step",
    count: formatEn,
    rows: count => `${formatEn(count)} items`,
    observationTitle: "What to notice",
    operation: (operation, scenario) => operation === "query" ? `Find customers where ${attribute(scenario)}`
      : operation === "move" ? `Change the town of ${moveBatch} customers to Redmond (index updated later)` : "Bulk import customers (index built together)",
    indexCall: ({ last }, scenario) => {
      if (!last) return "—";
      const { guarded } = last;
      const parts: string[] = [];
      if (guarded.kind === "query") parts.push(`${attribute(scenario)} → ${formatEn(guarded.listed)} primary keys`);
      else if (guarded.deferred) parts.push("Update not applied yet");
      else parts.push(`${formatEn(guarded.indexWrites)} index entries updated`);
      if (last.applied !== null) parts.push(`${formatEn(last.applied)} delayed changes applied`);
      return parts.join("; ");
    },
    dataCall: ({ last }, lane, scenario) => {
      if (!last) return "—";
      const outcome = last[lane];
      if (outcome.kind === "write") return `${last.operation === "move" ? "UPDATE" : "INSERT"} ${formatEn(outcome.sourceWrites)} items`;
      return lane === "direct"
        ? `Scan all items (${formatEn(outcome.work)}) and filter by ${attribute(scenario)}`
        : `Fetch ${formatEn(outcome.listed)} items by primary key`;
    },
    dataMeta: ({ items, matches }, scenario) => `${formatEn(items)} items · ${attribute(scenario)}: ${formatEn(matches)}`,
    indexMeta: ({ indexMatches }, scenario) => `${attribute(scenario)}: ${formatEn(indexMatches)}`,
    staleBadge: missing => `stale (${formatEn(missing)} missing)`,
    maintainerStatus: (state, lane) => {
      if (lane === "direct") return "There is no index. Nothing to maintain, but every query scans all items.";
      if (state.last?.applied != null) return `Applied ${formatEn(state.last.applied)} source changes to the index.`;
      if (state.pending.length > 0) return `${formatEn(pendingCount(state))} changes are not applied yet. They are applied at the end of step ${nextDue(state)}.`;
      return "The index has caught up with the source.";
    },
    result: (outcome, lane, scenario) => outcome.kind === "query"
      ? `${attribute(scenario)}: ${formatEn(outcome.listed)} returned${outcome.stale ? ` (actually ${formatEn(outcome.actual)})` : ""} · ${formatEn(outcome.work)} items processed${lane === "direct" ? " (full scan)" : ""}${outcome.stale ? " · incomplete" : ""}`
      : `Wrote ${formatEn(outcome.sourceWrites)} items to the source${outcome.indexWrites > 0 ? ` and ${formatEn(outcome.indexWrites)} to the index${outcome.deferred ? " (applied later)" : ""}` : ""}`,
    summary: ({ step, last, direct, guarded }) => last
      ? `Step ${step}. Items processed by reads: ${formatEn(direct.readWork)} without an index, ${formatEn(guarded.readWork)} with one.`
      : "Not started.",
    observation: (state, scenario) => {
      const { step, total, guarded, direct } = state;
      if (step === 0) return "Use Next step or Play to send the same operation to both lanes.";
      const gap = workGap(state);
      const write = writeGap(state);
      const base = `Items processed by reads: ${formatEn(direct.readWork)} versus ${formatEn(guarded.readWork)} (${gap >= 0 ? `${formatEn(gap)} fewer` : `${formatEn(-gap)} more`}). Writes: ${formatEn(direct.writeWork)} versus ${formatEn(guarded.writeWork)} (${write >= 0 ? `${formatEn(write)} more` : `${formatEn(-write)} fewer`}). Incomplete responses: ${guarded.stale}. `;
      const done = step >= total;
      if (scenario === "growth") return `${base}${done ? "The scan gets heavier in proportion to the data. The index cuts reads, but every write also updates the index." : ""}`;
      if (scenario === "lag") return `${base}${done ? "While the index lags, freshly changed items are missing from results. Decide how much lag is acceptable and monitor it." : ""}`;
      if (scenario === "skew") return `${base}${done ? "For a value that most items match, using the index does more work. Index only attributes that narrow the result." : ""}`;
      return `${base}${done ? "Only the matching items are read instead of every item. The gap widens as the data grows." : ""}`;
    },
  },
} satisfies Record<Language, IndexTableText>;
