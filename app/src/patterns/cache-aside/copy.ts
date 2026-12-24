import type { Language } from "../../app/language";
import type { CacheAsideState, Key, Operation, Outcome, Scenario } from "./model";

export type CacheAsideText = {
  scenario: string;
  scenarios: Record<Scenario, [name: string, description: string]>;
  keyPoint: string;
  ttl: string;
  scriptTitle: string;
  scriptHelp: (ttl: number) => string;
  direct: string;
  directHint: string;
  guarded: string;
  guardedHint: string;
  app: string;
  appRole: string;
  cache: string;
  cacheRole: string;
  noCache: string;
  empty: string;
  expired: string;
  database: string;
  databaseRole: string;
  trafficLegend: string;
  motionOff: string;
  idle: string;
  dbReads: string;
  hits: string;
  staleReads: string;
  observationTitle: string;
  operation: (operation: Operation) => string;
  cacheCall: (state: CacheAsideState) => string;
  dbCall: (state: CacheAsideState, lane: "direct" | "guarded") => string;
  result: (outcome: Outcome) => string;
  entry: (key: Key, version: number, age: number, ttl: number) => string;
  version: (key: Key, version: number) => string;
  staleBadge: string;
  summary: (state: CacheAsideState) => string;
  observation: (state: CacheAsideState, scenario: Scenario) => string;
};

const keyName = (key: Key) => `product:${key}`;

export const cacheAsideCopy = {
  ja: {
    scenario: "シナリオ",
    scenarios: {
      popular: ["人気データの繰り返し読み取り", "同じ2つの商品を8回読みます。キャッシュがあると、保存先への読み取りが減ります。TTL が切れたデータは再び保存先から読みます。"],
      invalidate: ["更新時にキャッシュを削除", "更新ではデータベースを書き換えたあと、キャッシュのキーを削除します。次の読み取りで新しい値が入り直します。"],
      stale: ["更新してもキャッシュを削除しない", "削除を忘れた場合です。TTL が切れるまで古い値が返ります。TTL は古さの上限にすぎません。"],
      restart: ["キャッシュの消失（再起動など）", "ステップ4でキャッシュが空になります。アプリはデータベースから読めるので、処理は続きますが、一時的に読み取りが増えます。"],
    },
    keyPoint: "読み取りではまずキャッシュを見て、無いときだけアプリがデータベースから読み、キャッシュに保存します。更新はデータベースに書き、キャッシュのキーを削除します。",
    ttl: "TTL（ステップ数）",
    scriptTitle: "操作の流れ",
    scriptHelp: ttl => `1ステップが1回の操作です。キャッシュに入れてから ${ttl} ステップたつと期限切れになります。`,
    direct: "キャッシュなし",
    directHint: "毎回データベースから読む",
    guarded: "キャッシュアサイド",
    guardedHint: "キャッシュを先に見て、無ければデータベース",
    app: "アプリ",
    appRole: "キャッシュ操作を行う",
    cache: "キャッシュ",
    cacheRole: "Azure Managed Redis など",
    noCache: "キャッシュなし",
    empty: "空",
    expired: "期限切れ",
    database: "データベース",
    databaseRole: "正本（Azure SQL Database など）",
    trafficLegend: "実線・黄色：要求 / 破線・緑：応答 / 赤：古い応答",
    motionOff: "アニメーションは無効です。操作と結果は下に表示されます。",
    idle: "未実行",
    dbReads: "データベース読み取り",
    hits: "キャッシュヒット",
    staleReads: "古い値の応答",
    observationTitle: "観察",
    operation: operation => operation.kind === "read" ? `${keyName(operation.key)} を読む`
      : operation.kind === "update" ? `${keyName(operation.key)} を更新` : "キャッシュ消失",
    cacheCall: ({ last }) => {
      if (!last) return "—";
      const { operation, guarded } = last;
      if (operation.kind === "restart") return "キャッシュが空になった";
      if (operation.kind === "update") return guarded.kind === "update" && guarded.invalidated ? `DEL ${keyName(operation.key)}` : "削除しない";
      return guarded.kind === "read" && guarded.source === "cache" ? `GET ${keyName(operation.key)} → ヒット` : `GET ${keyName(operation.key)} → ミス、DB 読み取り後に SET`;
    },
    dbCall: ({ last }, lane) => {
      if (!last) return "—";
      const { operation } = last;
      const outcome = last[lane];
      if (operation.kind === "update") return `UPDATE ${keyName(operation.key)}`;
      if (operation.kind === "read" && outcome.kind === "read" && outcome.source === "db") return `SELECT ${keyName(operation.key)}`;
      return "アクセスなし";
    },
    result: outcome => outcome.kind === "read"
      ? `${keyName(outcome.key)} = v${outcome.version}（${outcome.source === "cache" ? "キャッシュ" : "DB"}）${outcome.stale ? " 古い値" : ""}`
      : outcome.kind === "update" ? `${keyName(outcome.key)} を v${outcome.version} に更新${outcome.invalidated ? "、キャッシュを削除" : ""}`
      : outcome.dropped > 0 ? `キャッシュの ${outcome.dropped} 件が消えた` : "影響なし（キャッシュなし）",
    entry: (key, version, age, ttl) => `${keyName(key)}: v${version} · 経過 ${age}/${ttl}`,
    version: (key, version) => `${keyName(key)}: v${version}`,
    staleBadge: "古い",
    summary: ({ step, last, guarded, direct }) => last
      ? `ステップ ${step}。データベース読み取りは、キャッシュなし ${direct.dbReads} 回、キャッシュアサイド ${guarded.dbReads} 回。`
      : "未開始。",
    observation: ({ guarded, direct, step, total }, scenario) => {
      if (step === 0) return "「1ステップ」または「再生」で、同じ操作を両方のレーンに送ります。";
      const saved = direct.dbReads - guarded.dbReads;
      const base = `データベース読み取りは ${direct.dbReads} 回に対し ${guarded.dbReads} 回（${saved >= 0 ? `${saved} 回減` : `${-saved} 回増`}）。`;
      const done = step >= total;
      if (scenario === "stale") return `${base}古い値を返した回数: ${guarded.stale}。${done ? "TTL が切れて初めて新しい値に追いつきました。更新時の削除がないと、TTL 分だけ古い値を許容することになります。" : ""}`;
      if (scenario === "invalidate") return `${base}古い値を返した回数: ${guarded.stale}。更新直後にキーを削除したため、次の読み取りで新しい値を取得しました。`;
      if (scenario === "restart") return `${base}キャッシュが消えてもデータベースから応答できます。ただし再び埋まるまで、データベースの読み取りが増えます。`;
      return `${base}${done ? "人気データほどキャッシュの効果が大きくなります。TTL を短くすると期限切れで読み取りが増えます。" : ""}`;
    },
  },
  en: {
    scenario: "Scenario",
    scenarios: {
      popular: ["Repeated reads of popular data", "Eight reads over two products. With a cache, fewer reads reach the data store. Entries whose TTL has passed are loaded from the store again."],
      invalidate: ["Delete the cached entry on update", "An update writes to the database, then deletes the cache key. The next read loads the new value into the cache."],
      stale: ["Update without deleting the cache entry", "The delete was forgotten. Old values are returned until the TTL passes. The TTL only bounds how stale a value can get."],
      restart: ["Cache loss (for example, a restart)", "The cache becomes empty at step 4. The app can still read from the database, so requests keep working, but reads temporarily increase."],
    },
    keyPoint: "A read checks the cache first. Only on a miss does the app read the database and store the value in the cache. An update writes to the database and deletes the cached key.",
    ttl: "TTL (steps)",
    scriptTitle: "Operation script",
    scriptHelp: ttl => `Each step is one operation. An entry expires ${ttl} steps after it is cached.`,
    direct: "Without a cache",
    directHint: "Every read goes to the database",
    guarded: "Cache-aside",
    guardedHint: "Cache first, database on a miss",
    app: "App",
    appRole: "Runs the cache logic",
    cache: "Cache",
    cacheRole: "For example, Azure Managed Redis",
    noCache: "No cache",
    empty: "empty",
    expired: "expired",
    database: "Database",
    databaseRole: "Source of truth (for example, Azure SQL Database)",
    trafficLegend: "Solid / yellow: request · Dashed / green: response · Red: stale response",
    motionOff: "Animation is off. Operations and results are shown below.",
    idle: "Not run",
    dbReads: "Database reads",
    hits: "Cache hits",
    staleReads: "Stale responses",
    observationTitle: "What to notice",
    operation: operation => operation.kind === "read" ? `Read ${keyName(operation.key)}`
      : operation.kind === "update" ? `Update ${keyName(operation.key)}` : "Cache lost",
    cacheCall: ({ last }) => {
      if (!last) return "—";
      const { operation, guarded } = last;
      if (operation.kind === "restart") return "Cache became empty";
      if (operation.kind === "update") return guarded.kind === "update" && guarded.invalidated ? `DEL ${keyName(operation.key)}` : "No delete";
      return guarded.kind === "read" && guarded.source === "cache" ? `GET ${keyName(operation.key)} → hit` : `GET ${keyName(operation.key)} → miss, SET after the DB read`;
    },
    dbCall: ({ last }, lane) => {
      if (!last) return "—";
      const { operation } = last;
      const outcome = last[lane];
      if (operation.kind === "update") return `UPDATE ${keyName(operation.key)}`;
      if (operation.kind === "read" && outcome.kind === "read" && outcome.source === "db") return `SELECT ${keyName(operation.key)}`;
      return "Not accessed";
    },
    result: outcome => outcome.kind === "read"
      ? `${keyName(outcome.key)} = v${outcome.version} (${outcome.source === "cache" ? "cache" : "DB"})${outcome.stale ? " stale" : ""}`
      : outcome.kind === "update" ? `${keyName(outcome.key)} updated to v${outcome.version}${outcome.invalidated ? ", cache entry deleted" : ""}`
      : outcome.dropped > 0 ? `${outcome.dropped} cached entries lost` : "No effect (no cache)",
    entry: (key, version, age, ttl) => `${keyName(key)}: v${version} · age ${age}/${ttl}`,
    version: (key, version) => `${keyName(key)}: v${version}`,
    staleBadge: "stale",
    summary: ({ step, last, guarded, direct }) => last
      ? `Step ${step}. Database reads: ${direct.dbReads} without a cache, ${guarded.dbReads} with cache-aside.`
      : "Not started.",
    observation: ({ guarded, direct, step, total }, scenario) => {
      if (step === 0) return "Use Next step or Play to send the same operation to both lanes.";
      const saved = direct.dbReads - guarded.dbReads;
      const base = `Database reads: ${direct.dbReads} versus ${guarded.dbReads} (${saved >= 0 ? `${saved} fewer` : `${-saved} more`}). `;
      const done = step >= total;
      if (scenario === "stale") return `${base}Stale responses: ${guarded.stale}. ${done ? "The cache caught up only after the TTL passed. Without a delete on update, you accept staleness up to the TTL." : ""}`;
      if (scenario === "invalidate") return `${base}Stale responses: ${guarded.stale}. The key was deleted right after the update, so the next read loaded the new value.`;
      if (scenario === "restart") return `${base}The database can still answer when the cache is gone, but reads rise until the cache fills again.`;
      return `${base}${done ? "The more often data is read, the more a cache helps. A shorter TTL causes more reads when entries expire." : ""}`;
    },
  },
} satisfies Record<Language, CacheAsideText>;
