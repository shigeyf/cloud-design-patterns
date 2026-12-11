import type { Language } from "../../app/language";
import type { BackendId, BackendStatus, ChangeKey, Outcome, RoutingScenario, RoutingState } from "./model";

export type RoutingCopy = {
  scenario: string;
  scenarios: Record<RoutingScenario, [name: string, description: string]>;
  purpose: string;
  scriptTitle: string;
  request: string;
  change: string;
  current: string;
  requestEvent: (path: string) => string;
  changes: Record<ChangeKey, string>;
  direct: string;
  gateway: string;
  client: string;
  clientDirect: string;
  clientGateway: string;
  entry: string;
  gatewayNode: string;
  gatewayNote: string;
  directRules: string;
  gatewayRules: string;
  ruleEdited: string;
  ruleStale: string;
  backends: Record<BackendId, string>;
  status: Record<BackendStatus, string>;
  outcomes: Record<Outcome, string>;
  marks: Record<Outcome, string>;
  noRequest: string;
  changedNow: string;
  last: (path: string, address: string | null) => string;
  endpoints: string;
  clientChanges: string;
  missed: string;
  observation: string;
  ready: string;
  sameBefore: string;
  sameAfter: string;
  edited: Record<ChangeKey, string>;
  differ: Record<RoutingScenario, string>;
  done: (changes: number) => string;
  summary: (event: string, direct: string, gateway: string) => string;
};

export const routingCopy = {
  ja: {
    scenario: "シナリオ",
    scenarios: {
      split: ["サービスの分割（パスで振り分け）", "カタログ API が担っていたレビュー機能を、新しい「レビュー」サービスに切り出します。"],
      moved: ["バックエンドの移転（アドレスの変更）", "「注文」サービスを新しいアドレスへ移し、古いアドレスを停止します。"],
      rollout: ["バージョンの切り替えと切り戻し", "カタログ API を v1 から v2 へ切り替え、不具合が見つかったので v1 に戻します。"],
    },
    purpose: "どのシナリオでも、すでに配布済みのクライアントはまだ更新されていないものとします。左は、クライアントが転送先の一覧を持つ構成です。右は、クライアントが入口の URL だけを知り、ゲートウェイが転送先を決める構成です。同じ要求の流れと同じ運用の変更を、左右に与えます。",
    scriptTitle: "シナリオの流れ",
    request: "要求",
    change: "運用の変更",
    current: "現在",
    requestEvent: path => `クライアントが GET ${path} を送ります。`,
    changes: {
      split: "レビュー機能を新しい「レビュー」サービスに分割します。カタログはもう /reviews を処理しません。",
      moved: "「注文」サービスを orders-b.internal へ移し、旧アドレスの orders-a.internal を停止します。",
      cutover: "カタログ v2 を公開し、/products の転送先を v1 から v2 に切り替えます。",
      rollback: "v2 に不具合が見つかったため、/products の転送先を v1 に戻します。",
    },
    direct: "ゲートウェイなし：クライアントが転送先を持つ",
    gateway: "ゲートウェイルーティング：ゲートウェイが転送先を持つ",
    client: "クライアント",
    clientDirect: "転送先の一覧をアプリに内蔵",
    clientGateway: "知っている宛先は入口の 1 つだけ",
    entry: "api.example.com",
    gatewayNode: "ゲートウェイ",
    gatewayNote: "ルーティング表を 1 か所で管理",
    directRules: "クライアント内蔵の転送先（パス → 宛先）",
    gatewayRules: "ゲートウェイのルーティング表（パス → 宛先）",
    ruleEdited: "変更済み",
    ruleStale: "古いまま",
    backends: {
      catalog: "カタログ", catalogV1: "カタログ v1", catalogV2: "カタログ v2", cart: "カート",
      orders: "注文", ordersNew: "注文", reviews: "レビュー",
    },
    status: { pending: "未デプロイ", active: "稼働中", retired: "停止済み" },
    outcomes: {
      ok: "成功：意図した転送先に届きました",
      notFound: "失敗：404 Not Found。このサービスはもう処理しません",
      unreachable: "失敗：接続できません。停止したアドレスです",
      stale: "意図と違う版が応答しました。切り替えが届いていません",
    },
    marks: { ok: "✓ 成功", notFound: "✗ 404", unreachable: "✗ 接続不可", stale: "△ 旧版が応答" },
    noRequest: "まだ要求を送っていません。",
    changedNow: "運用の変更を適用しました。",
    last: (path, address) => `最後の要求 GET ${path} → ${address ?? "転送先なし"}。`,
    endpoints: "クライアントが知るべき宛先",
    clientChanges: "クライアントの更新が必要な変更",
    missed: "意図した転送先に届かなかった要求",
    observation: "観察",
    ready: "「1ステップ」または「再生」で始めます。運用の変更が起きるまでは、左右とも同じ結果になります。",
    sameBefore: "変更前は、左右とも要求が意図した転送先に届きます。通常時の結果は、ゲートウェイがあっても変わりません。",
    sameAfter: "この要求は変更の影響を受けないか、すでに合わせてあるため、左右とも成功します。違いは、そこに至るまでに必要だった作業にあります。",
    edited: {
      split: "ゲートウェイは /reviews* のルール 1 行を書き換えました。クライアントは何も変えていません。ゲートウェイなしでは、新しい宛先を知るクライアントの新版が必要です。",
      moved: "ゲートウェイは /orders* の転送先を新しいアドレスに書き換えました。クライアントは何も変えていません。ゲートウェイなしでは、新しいアドレスを持つクライアントの新版が必要です。",
      cutover: "ゲートウェイは /products* の転送先を v2 に書き換えました。クライアントは何も変えていません。ゲートウェイなしでは、v2 を呼ぶクライアントの新版が必要です。",
      rollback: "ゲートウェイは /products* の転送先を v1 に戻しました。ルール 1 行の変更で、クライアントに影響なく切り戻せます。",
    },
    differ: {
      split: "ゲートウェイなし：クライアントは今もカタログに /reviews を送り、404 になります。ゲートウェイあり：ルールが /reviews* をレビューサービスへ振り分けます。",
      moved: "ゲートウェイなし：クライアントは停止した旧アドレスに送り、接続できません。ゲートウェイあり：ルールが新しいアドレスを指すため、同じクライアントのまま成功します。",
      rollout: "ゲートウェイなし：クライアントは v1 に送り続け、v2 に切り替えられません。ゲートウェイあり：ルール 1 行の変更で v2 に届きます。",
    },
    done: changes => `まとめ：運用の変更は ${changes} 回でした。ゲートウェイなしでは、クライアントに反映するたびに改修と再配布が必要です。ゲートウェイありでは、ルーティング表の書き換えだけで、クライアントは変更していません。`,
    summary: (event, direct, gateway) => `${event} ゲートウェイなし：${direct}。ゲートウェイあり：${gateway}。`,
  },
  en: {
    scenario: "Scenario",
    scenarios: {
      split: ["Splitting a service (path-based routing)", "The reviews feature is carved out of the Catalog API into a new Reviews service."],
      moved: ["Moving a backend (new address)", "The Orders service moves to a new address and the old address is shut down."],
      rollout: ["Switching versions and rolling back", "The Catalog API switches from v1 to v2, then goes back to v1 after a defect is found."],
    },
    purpose: "In every scenario, clients that are already in the field have not been updated. On the left, the client holds a list of backend addresses. On the right, the client knows only the entry URL and the gateway decides where to route. Both sides receive the same requests and the same operational changes.",
    scriptTitle: "Scenario timeline",
    request: "Request",
    change: "Operational change",
    current: "Now",
    requestEvent: path => `The client sends GET ${path}.`,
    changes: {
      split: "The reviews feature is split out into a new Reviews service. Catalog no longer handles /reviews.",
      moved: "The Orders service moves to orders-b.internal, and the old address orders-a.internal is shut down.",
      cutover: "Catalog v2 is released and /products is switched from v1 to v2.",
      rollback: "A defect is found in v2, so /products is switched back to v1.",
    },
    direct: "Without a gateway: the client holds the routes",
    gateway: "Gateway Routing: the gateway holds the routes",
    client: "Client",
    clientDirect: "Route list built into the app",
    clientGateway: "Knows only one entry address",
    entry: "api.example.com",
    gatewayNode: "Gateway",
    gatewayNote: "One routing table, managed in one place",
    directRules: "Routes built into the client (path → address)",
    gatewayRules: "Gateway routing table (path → address)",
    ruleEdited: "Edited",
    ruleStale: "Out of date",
    backends: {
      catalog: "Catalog", catalogV1: "Catalog v1", catalogV2: "Catalog v2", cart: "Cart",
      orders: "Orders", ordersNew: "Orders", reviews: "Reviews",
    },
    status: { pending: "Not deployed", active: "Running", retired: "Shut down" },
    outcomes: {
      ok: "Success: reached the intended backend",
      notFound: "Failed: 404 Not Found. This service no longer handles the path",
      unreachable: "Failed: cannot connect. The address has been shut down",
      stale: "The old version answered. The switch did not reach this client",
    },
    marks: { ok: "✓ Success", notFound: "✗ 404", unreachable: "✗ No connection", stale: "△ Old version" },
    noRequest: "No request has been sent yet.",
    changedNow: "The operational change has been applied.",
    last: (path, address) => `Last request GET ${path} → ${address ?? "no route"}.`,
    endpoints: "Addresses a client must know",
    clientChanges: "Changes needing a client update",
    missed: "Requests that missed the intended backend",
    observation: "Observation",
    ready: "Press “Next step” or “Play” to begin. Until an operational change happens, both sides give the same results.",
    sameBefore: "Before the change, requests reach the intended backend on both sides. The gateway does not change normal-case results.",
    sameAfter: "This request is unaffected by the change or already matches it, so both sides succeed. The difference lies in the work it took to get here.",
    edited: {
      split: "The gateway rewrote one /reviews* rule. The client did not change. Without a gateway, you would need a new client release that knows the new address.",
      moved: "The gateway rewrote the target of /orders* to the new address. The client did not change. Without a gateway, you would need a new client release with the new address.",
      cutover: "The gateway rewrote the target of /products* to v2. The client did not change. Without a gateway, you would need a new client release that calls v2.",
      rollback: "The gateway switched /products* back to v1. One rule edit rolls back without touching the client.",
    },
    differ: {
      split: "Without a gateway: the client still sends /reviews to Catalog and gets a 404. With the gateway: a rule sends /reviews* to the Reviews service.",
      moved: "Without a gateway: the client sends to the retired address and cannot connect. With the gateway: the rule points at the new address, so the same client succeeds.",
      rollout: "Without a gateway: the client keeps calling v1 and cannot move to v2. With the gateway: one rule edit sends it to v2.",
    },
    done: changes => `Summary: there were ${changes} operational changes. Without a gateway, reflecting each one in the client needs a code change and a new release. With the gateway, only the routing table was edited and the client did not change.`,
    summary: (event, direct, gateway) => `${event} Without a gateway: ${direct}. With the gateway: ${gateway}.`,
  },
} satisfies Record<Language, RoutingCopy>;

export function routingObservation(state: RoutingState, scenario: RoutingScenario, text: RoutingCopy) {
  const { event, direct, gateway, changes, complete } = state;
  if (!event) return text.ready;
  const base = event.kind === "change" ? text.edited[event.key]
    : direct.last?.outcome !== gateway.last?.outcome ? text.differ[scenario]
    : changes === 0 ? text.sameBefore : text.sameAfter;
  return complete ? `${base} ${text.done(changes)}` : base;
}
