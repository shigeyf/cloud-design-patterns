import type { Language } from "../../app/language";
import type { MaterializedViewState, Operation, Outcome, Scenario } from "./model";
import { totalWork } from "./model";

type Lane = "direct" | "guarded";

export type MaterializedViewText = {
  scenario: string;
  scenarios: Record<Scenario, [name: string, description: string]>;
  keyPoint: string;
  sourceRows: string;
  refreshEvery: string;
  scriptTitle: string;
  scriptHelp: (refreshEvery: number) => string;
  direct: string;
  directHint: string;
  guarded: string;
  guardedHint: string;
  app: string;
  appRole: string;
  view: string;
  viewRole: string;
  noView: string;
  source: string;
  sourceRole: string;
  refreshJob: string;
  trafficLegend: string;
  idle: string;
  queryWork: string;
  refreshWork: string;
  totalWork: string;
  staleReads: string;
  workTitle: string;
  count: (count: number) => string;
  rows: (count: number) => string;
  observationTitle: string;
  operation: (operation: Operation) => string;
  viewCall: (state: MaterializedViewState) => string;
  sourceCall: (state: MaterializedViewState, lane: Lane) => string;
  sourceMeta: (state: MaterializedViewState) => string;
  viewMeta: (state: MaterializedViewState) => string;
  staleBadge: (behind: number) => string;
  refreshStatus: (state: MaterializedViewState, lane: Lane, refreshEvery: number) => string;
  result: (outcome: Outcome, lane: Lane) => string;
  summary: (state: MaterializedViewState) => string;
  observation: (state: MaterializedViewState, scenario: Scenario) => string;
};

const format = (language: Language) => (count: number) => count.toLocaleString(language === "ja" ? "ja-JP" : "en-US");
const formatJa = format("ja");
const formatEn = format("en");

const diff = (state: MaterializedViewState) => totalWork(state.direct) - totalWork(state.guarded);

export const materializedViewCopy = {
  ja: {
    scenario: "シナリオ",
    scenarios: {
      reads: ["同じレポートを繰り返し読む", "ソースは変わらず、売上レポートを6回照会します。ビューがあると、2回目以降も用意済みの1行を読むだけです。"],
      updates: ["更新が入る（リフレッシュの遅れ）", "照会の合間にソースが更新されます。ビューは次のリフレッシュまで古いままなので、古い値が返ることがあります。リフレッシュ間隔を1にすると解消します。"],
      growth: ["データが増える", "一括取り込みでソースの行が増えます。ビューなしの照会は行数に比例して重くなりますが、ビューの読み取りは変わりません。"],
      writes: ["書き込み中心（向かない例）", "更新が多く、照会は少ない場合です。リフレッシュ間隔を1にすると、ビューの更新処理のほうが重くなる場合があります。"],
    },
    keyPoint: "集計や結合を照会のたびに行うと、ソースの行数ぶんの処理が毎回かかります。ビューは先に作っておき、照会は用意済みの行を読むだけにします。その代わり、リフレッシュまでは古い値になり、リフレッシュ自体にも処理がかかります。",
    sourceRows: "ソースの行数（千行）",
    refreshEvery: "リフレッシュ間隔（ステップ）",
    scriptTitle: "操作の流れ",
    scriptHelp: refreshEvery => `1ステップが1回の操作です。ソースに変更があるとき、前回のリフレッシュから ${refreshEvery} ステップ以上たった時点で、そのステップの操作のあとにビューを更新します。`,
    direct: "ビューなし",
    directHint: "照会のたびに結合・集計する",
    guarded: "マテリアライズドビュー",
    guardedHint: "先に作った集計結果を読む",
    app: "アプリ",
    appRole: "売上レポートを照会・注文を更新する",
    view: "ビュー",
    viewRole: "集計済みの読み取り用データ",
    noView: "ビューなし",
    source: "ソーステーブル",
    sourceRole: "注文・顧客・商品（正本）",
    refreshJob: "リフレッシュ処理",
    trafficLegend: "黄: 要求 · 青: 応答（赤: 古い値） · 紫: 操作後のリフレッシュ",
    idle: "未実行",
    queryWork: "照会の処理行数",
    refreshWork: "リフレッシュの処理行数",
    totalWork: "処理行数の合計",
    staleReads: "古い値の応答",
    workTitle: "このステップの処理量",
    count: formatJa,
    rows: count => `${formatJa(count)} 行`,
    observationTitle: "観察",
    operation: operation => operation === "query" ? "売上レポートを照会"
      : operation === "change" ? "注文を更新（行数は同じ）" : "注文を一括取り込み（行が増える）",
    viewCall: ({ last }) => last?.operation === "query" ? "SELECT（用意済みの1行）" : "—",
    sourceCall: ({ last }, lane) => {
      if (!last) return "—";
      const parts: string[] = [];
      if (last.operation === "query" && lane === "direct") parts.push(`JOIN + GROUP BY（${formatJa(last.direct.kind === "query" ? last.direct.work : 0)} 行を処理）`);
      if (last.operation !== "query") parts.push("INSERT / UPDATE");
      if (lane === "guarded" && last.refreshedRows !== null) parts.push(`リフレッシュが ${formatJa(last.refreshedRows)} 行を読む`);
      return parts.join("、") || "アクセスなし";
    },
    sourceMeta: ({ rows, version }) => `${formatJa(rows)} 行 · v${version}`,
    viewMeta: ({ viewVersion, lastRefresh }) => `v${viewVersion} · 最終リフレッシュ: ステップ ${lastRefresh}`,
    staleBadge: behind => `古い（ソースより ${behind} 版遅れ）`,
    refreshStatus: (state, lane, refreshEvery) => {
      if (lane === "direct") return "リフレッシュなし（毎回ソースを集計する）";
      if (state.last?.refreshedRows != null) return `リフレッシュを実行: ソース ${formatJa(state.last.refreshedRows)} 行を再集計し、ビューを v${state.viewVersion} に更新しました。`;
      if (state.version !== state.viewVersion) return `未反映の変更があります（ビュー v${state.viewVersion}、ソース v${state.version}）。ステップ ${state.lastRefresh + refreshEvery} 以降にリフレッシュします。`;
      return "ソースに未反映の変更はありません。リフレッシュは不要です。";
    },
    result: (outcome, lane) => outcome.kind === "query"
      ? `売上レポート v${outcome.version}（${lane === "direct" ? "ソースを直接集計" : "ビューから取得"}）· ${formatJa(outcome.work)} 行を処理${outcome.stale ? " · 古い値" : ""}`
      : `ソースを v${outcome.version} に更新（${formatJa(outcome.rows)} 行）`,
    summary: ({ step, last, direct, guarded }) => last
      ? `ステップ ${step}。処理行数の合計は、ビューなし ${formatJa(totalWork(direct))} 行、ビューあり ${formatJa(totalWork(guarded))} 行。`
      : "未開始。",
    observation: (state, scenario) => {
      const { step, total, direct, guarded } = state;
      if (step === 0) return "「1ステップ」または「再生」で、同じ操作を両方のレーンに送ります。";
      const gap = diff(state);
      const base = `処理行数の合計は ${formatJa(totalWork(direct))} 行に対し ${formatJa(totalWork(guarded))} 行（${gap >= 0 ? `${formatJa(gap)} 行少ない` : `${formatJa(-gap)} 行多い`}）。古い値を返した回数: ${guarded.stale}。`;
      const done = step >= total;
      if (scenario === "updates") return `${base}${done ? "ビューは次のリフレッシュまで古い値を返します。許容できる古さを決め、リフレッシュ間隔を合わせます。" : ""}`;
      if (scenario === "growth") return `${base}${done ? "行が増えると、ビューなしの照会は重くなります。ビューの読み取りは同じ1行ですが、リフレッシュの処理行数も増えます。" : ""}`;
      if (scenario === "writes") return `${base}${done ? "更新が多く照会が少ないと、リフレッシュの処理がビューの利点を上回ります。この場合はビューを使わない設計も検討します。" : ""}`;
      return `${base}${done ? "同じ結果を何度も読むほど、先にビューを作る効果が大きくなります。" : ""}`;
    },
  },
  en: {
    scenario: "Scenario",
    scenarios: {
      reads: ["Read the same report repeatedly", "The source does not change while the sales report is queried six times. With a view, every read just fetches one prepared row."],
      updates: ["Updates arrive (refresh lag)", "The source is updated between queries. The view stays out of date until the next refresh, so a query can return an old value. A refresh interval of 1 removes that."],
      growth: ["Data grows", "A bulk import adds source rows. Queries without a view get heavier in proportion to the rows, while reading the view stays the same."],
      writes: ["Write-heavy (a poor fit)", "Many updates and few queries. With a refresh interval of 1, maintaining the view can cost more than the queries it saves."],
    },
    keyPoint: "Joining and aggregating at query time costs work proportional to the source rows on every query. A view is prepared ahead of time so a query only reads a prepared row. In exchange, it can be out of date until the next refresh, and the refresh itself costs work.",
    sourceRows: "Source rows (thousands)",
    refreshEvery: "Refresh interval (steps)",
    scriptTitle: "Operation script",
    scriptHelp: refreshEvery => `Each step is one operation. When the source has changed and at least ${refreshEvery} steps have passed since the last refresh, the view is refreshed after that step's operation.`,
    direct: "Without a view",
    directHint: "Join and aggregate on every query",
    guarded: "Materialized view",
    guardedHint: "Read a result prepared ahead of time",
    app: "App",
    appRole: "Queries the sales report and updates orders",
    view: "View",
    viewRole: "Prepared, read-optimized data",
    noView: "No view",
    source: "Source tables",
    sourceRole: "Orders, customers, products (source of truth)",
    refreshJob: "Refresh job",
    trafficLegend: "Yellow: request · Blue: response (red: stale) · Purple: refresh after the operation",
    idle: "Not run",
    queryWork: "Rows processed by queries",
    refreshWork: "Rows processed by refresh",
    totalWork: "Total rows processed",
    staleReads: "Stale responses",
    workTitle: "Work in this step",
    count: formatEn,
    rows: count => `${formatEn(count)} rows`,
    observationTitle: "What to notice",
    operation: operation => operation === "query" ? "Query the sales report"
      : operation === "change" ? "Update an order (same row count)" : "Bulk import orders (more rows)",
    viewCall: ({ last }) => last?.operation === "query" ? "SELECT (one prepared row)" : "—",
    sourceCall: ({ last }, lane) => {
      if (!last) return "—";
      const parts: string[] = [];
      if (last.operation === "query" && lane === "direct") parts.push(`JOIN + GROUP BY (${formatEn(last.direct.kind === "query" ? last.direct.work : 0)} rows processed)`);
      if (last.operation !== "query") parts.push("INSERT / UPDATE");
      if (lane === "guarded" && last.refreshedRows !== null) parts.push(`refresh reads ${formatEn(last.refreshedRows)} rows`);
      return parts.join("; ") || "Not accessed";
    },
    sourceMeta: ({ rows, version }) => `${formatEn(rows)} rows · v${version}`,
    viewMeta: ({ viewVersion, lastRefresh }) => `v${viewVersion} · last refresh: step ${lastRefresh}`,
    staleBadge: behind => `stale (${behind} ${behind === 1 ? "version" : "versions"} behind the source)`,
    refreshStatus: (state, lane, refreshEvery) => {
      if (lane === "direct") return "No refresh (the source is aggregated every time)";
      if (state.last?.refreshedRows != null) return `Refresh ran: re-aggregated ${formatEn(state.last.refreshedRows)} source rows and updated the view to v${state.viewVersion}.`;
      if (state.version !== state.viewVersion) return `Changes are pending (view v${state.viewVersion}, source v${state.version}). The refresh runs at step ${state.lastRefresh + refreshEvery} or later.`;
      return "No unapplied changes in the source, so no refresh is needed.";
    },
    result: (outcome, lane) => outcome.kind === "query"
      ? `Sales report v${outcome.version} (${lane === "direct" ? "aggregated from the source" : "read from the view"}) · ${formatEn(outcome.work)} rows processed${outcome.stale ? " · stale" : ""}`
      : `Source updated to v${outcome.version} (${formatEn(outcome.rows)} rows)`,
    summary: ({ step, last, direct, guarded }) => last
      ? `Step ${step}. Total rows processed: ${formatEn(totalWork(direct))} without a view, ${formatEn(totalWork(guarded))} with the view.`
      : "Not started.",
    observation: (state, scenario) => {
      const { step, total, direct, guarded } = state;
      if (step === 0) return "Use Next step or Play to send the same operation to both lanes.";
      const gap = diff(state);
      const base = `Total rows processed: ${formatEn(totalWork(direct))} versus ${formatEn(totalWork(guarded))} (${gap >= 0 ? `${formatEn(gap)} fewer` : `${formatEn(-gap)} more`}). Stale responses: ${guarded.stale}. `;
      const done = step >= total;
      if (scenario === "updates") return `${base}${done ? "The view returns old values until the next refresh. Decide how much staleness is acceptable and set the refresh interval to match." : ""}`;
      if (scenario === "growth") return `${base}${done ? "As rows grow, queries without a view get heavier. Reading the view still touches one row, but the rows processed by each refresh grow too." : ""}`;
      if (scenario === "writes") return `${base}${done ? "With many writes and few queries, refresh work can outweigh the benefit of the view. Consider not using a view in this case." : ""}`;
      return `${base}${done ? "The more often the same result is read, the more it pays to prepare the view ahead of time." : ""}`;
    },
  },
} satisfies Record<Language, MaterializedViewText>;
