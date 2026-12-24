import type { Language } from "../../app/language";
import type { Scenario, ShardingConfig, ShardingState, Strategy } from "./model";

export type ShardingText = {
  scenario: string;
  scenarios: Record<Scenario, [name: string, description: string]>;
  keyPoint: string;
  strategy: string;
  strategies: Record<Strategy, string>;
  shards: string;
  capacity: string;
  single: string;
  singleHint: string;
  sharded: string;
  shardedHint: string;
  app: string;
  appRole: string;
  router: string;
  routerRole: (strategy: Strategy, shards: number) => string;
  store: string;
  storeRole: string;
  shard: (index: number) => string;
  shardRole: (strategy: Strategy, index: number, range: string, shards: number) => string;
  load: (load: number, capacity: number) => string;
  over: string;
  idle: string;
  ok: string;
  keys: (keys: readonly string[]) => string;
  notStarted: string;
  stepResult: (requests: number, served: number, rejected: number) => string;
  busiest: (shard: number, load: number, capacity: number) => string;
  served: string;
  rejected: string;
  peak: string;
  trafficLegend: string;
  observationTitle: string;
  summary: (state: ShardingState) => string;
  observation: (state: ShardingState, config: ShardingConfig) => string;
};

export const shardingCopy = {
  ja: {
    scenario: "シナリオ",
    scenarios: {
      spread: ["均等に分かれるキー", "テナント ID のように、キーが満遍なく使われます。シャードが負荷を分け合うので、1つのストアでは溢れる量でも処理できます。"],
      hot: ["特定のキーに集中（ホットキー）", "大きなテナントなど、1つのキーに要求の大半が集まります。同じキーは必ず同じシャードへ届くため、そのシャードだけが溢れます。"],
      sequential: ["増え続ける ID への書き込み", "注文 ID のように新しい ID が次々に増えます。範囲で分割すると、最新の範囲を持つシャードに書き込みが集中します。分割方式を切り替えて比べます。"],
    },
    keyPoint: "キー（分割キー）の値で担当するシャードを決め、データと要求を複数のストアに分けます。ただし分割キーの選び方が悪いと、特定のシャードだけが高負荷になります。",
    strategy: "分割方式",
    strategies: { hash: "ハッシュ（キーのハッシュ値で決める）", range: "範囲（キーの範囲で決める）" },
    shards: "シャード数",
    capacity: "1ノードの処理能力（件/ステップ）",
    single: "分割なし（単一ストア）",
    singleHint: "すべてのキーを1つのデータストアで処理する",
    sharded: "シャーディング",
    shardedHint: "分割キーで担当シャードへ振り分ける",
    app: "アプリ",
    appRole: "要求を受け取る",
    router: "アプリ（ルーター）",
    routerRole: (strategy, shards) => strategy === "hash" ? `シャード = hash(キー) % ${shards}` : "キーの範囲からシャードを選ぶ",
    store: "データストア",
    storeRole: "全キーを保持",
    shard: index => `シャード ${index + 1}`,
    shardRole: (strategy, index, range, shards) => strategy === "hash" ? `hash % ${shards} = ${index}` : `キー ${range}`,
    load: (load, capacity) => `負荷 ${load} / ${capacity}`,
    over: "能力超過",
    idle: "待機",
    ok: "処理可",
    keys: keys => keys.length > 0 ? `キー: ${keys.join("、")}` : "キー: なし",
    notStarted: "未実行",
    stepResult: (requests, served, rejected) => `${requests} 件の要求 → 処理 ${served} 件、能力超過 ${rejected} 件`,
    busiest: (shard, load, capacity) => `最も忙しいのはシャード ${shard + 1}（${load} / ${capacity}）`,
    served: "処理できた要求",
    rejected: "能力超過で拒否",
    peak: "1ノードの最大負荷（直近）",
    trafficLegend: "黄: 要求、緑: 処理、赤: 能力超過。球は各経路の要求グループを表します。動きをオフにしても結果は下に表示されます。",
    observationTitle: "観察",
    summary: ({ step, single, sharded }) => step === 0
      ? "未開始。"
      : `ステップ ${step}。能力超過の要求は、単一ストア ${single.rejected} 件、シャーディング ${sharded.rejected} 件。`,
    observation: ({ step, total, single, sharded }, { scenario, strategy }) => {
      if (step === 0) return "「1ステップ」または「再生」で、同じ要求を両方のレーンに送ります。";
      const base = `能力超過で拒否された要求は、単一ストア ${single.rejected} 件に対し、シャーディング ${sharded.rejected} 件。`;
      if (step < total) return base;
      if (single.rejected === 0) return `${base}どちらも処理能力に収まっています。1ノードの処理能力を下げると、差が見えます。`;
      if (scenario === "hot") {
        return `${base}同じキーは常に同じシャードへ届くので、シャードを増やしてもホットキーを持つシャードの負荷は変わりません。他のシャードに余裕があっても使えません。分割キーの見直しや、ホットなキーだけを別に扱う設計が必要です。`;
      }
      if (scenario === "sequential" && strategy === "range") {
        return `${base}新しい ID は常に最後の範囲へ入るため、1つのシャードだけが溢れ、分割しても単一ストアとほぼ同じ結果になります。分割方式をハッシュにして試してください。`;
      }
      if (scenario === "sequential") {
        return `${base}ハッシュなら連続した ID も散らばり、負荷が分かれます。代わりに「直近の ID を範囲で一覧する」ような検索は、複数のシャードにまたがります。`;
      }
      return sharded.rejected === 0
        ? `${base}キーが均等に分かれるので、各シャードの負荷が低く保たれます。`
        : `${base}シャード数が少ない、または1ノードの処理能力が低いため、一部のシャードがまだ溢れています。シャードを増やして比べてください。`;
    },
  },
  en: {
    scenario: "Scenario",
    scenarios: {
      spread: ["Evenly distributed keys", "Keys are used evenly, like tenant IDs. The shards share the load, so they absorb what a single store cannot."],
      hot: ["Traffic concentrated on one key (hot key)", "Most requests target one key, such as a very large tenant. The same key always reaches the same shard, so only that shard overflows."],
      sequential: ["Writes with ever-growing IDs", "New IDs keep increasing, like order IDs. With range partitioning, the shard that owns the newest range takes all the writes. Switch the strategy to compare."],
    },
    keyPoint: "The value of the shard key decides which shard owns the data and handles the request, so data and traffic are split across several stores. A poor shard key, however, makes one shard take most of the load.",
    strategy: "Sharding strategy",
    strategies: { hash: "Hash (decided by the key's hash)", range: "Range (decided by the key's range)" },
    shards: "Number of shards",
    capacity: "Capacity per node (requests/step)",
    single: "Without sharding (single store)",
    singleHint: "One data store handles every key",
    sharded: "Sharding",
    shardedHint: "The shard key routes each request to its shard",
    app: "App",
    appRole: "Receives requests",
    router: "App (router)",
    routerRole: (strategy, shards) => strategy === "hash" ? `shard = hash(key) % ${shards}` : "Picks the shard from the key range",
    store: "Data store",
    storeRole: "Holds every key",
    shard: index => `Shard ${index + 1}`,
    shardRole: (strategy, index, range, shards) => strategy === "hash" ? `hash % ${shards} = ${index}` : `keys ${range}`,
    load: (load, capacity) => `Load ${load} / ${capacity}`,
    over: "Over capacity",
    idle: "Idle",
    ok: "Within capacity",
    keys: keys => keys.length > 0 ? `Keys: ${keys.join(", ")}` : "Keys: none",
    notStarted: "Not run",
    stepResult: (requests, served, rejected) => `${requests} requests → ${served} served, ${rejected} over capacity`,
    busiest: (shard, load, capacity) => `Busiest: shard ${shard + 1} (${load} / ${capacity})`,
    served: "Requests served",
    rejected: "Rejected over capacity",
    peak: "Peak load on one node (latest)",
    trafficLegend: "Yellow: request, green: served, red: over capacity. Each dot represents a group of requests on that route. Results remain below when motion is off.",
    observationTitle: "What to notice",
    summary: ({ step, single, sharded }) => step === 0
      ? "Not started."
      : `Step ${step}. Requests over capacity: ${single.rejected} for the single store, ${sharded.rejected} with sharding.`,
    observation: ({ step, total, single, sharded }, { scenario, strategy }) => {
      if (step === 0) return "Use Next step or Play to send the same requests to both lanes.";
      const base = `Requests rejected over capacity: ${single.rejected} for the single store versus ${sharded.rejected} with sharding. `;
      if (step < total) return base;
      if (single.rejected === 0) return `${base}Both stay within capacity. Lower the capacity per node to see the difference.`;
      if (scenario === "hot") {
        return `${base}The same key always reaches the same shard, so adding shards does not reduce the load on the shard that owns the hot key, and spare capacity elsewhere cannot help. You need to revisit the shard key or handle the hot key separately.`;
      }
      if (scenario === "sequential" && strategy === "range") {
        return `${base}New IDs always fall into the last range, so one shard overflows and the result is nearly the same as a single store. Switch the strategy to hash and try again.`;
      }
      if (scenario === "sequential") {
        return `${base}With hash, consecutive IDs are scattered and the load is shared. The cost is that a query like "list the latest IDs by range" now spans several shards.`;
      }
      return sharded.rejected === 0
        ? `${base}The keys are evenly distributed, so each shard stays lightly loaded.`
        : `${base}With few shards or a low capacity per node, some shards still overflow. Add shards and compare.`;
    },
  },
} satisfies Record<Language, ShardingText>;
