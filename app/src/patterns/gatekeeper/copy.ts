import type { Language } from "../../app/language";
import type { Backend, Kind, Outcome, Request, Scenario } from "./model";

const ja = {
  scenarioLabel: "要求の流れ",
  scenarios: {
    mixed: ["正当な要求と不正な要求が混ざる", "公開アドレスに、正当な要求と、無効なトークン・不正な入力・形式の崩れた要求が届きます。"],
    direct: ["入口を迂回して直接呼ばれる", "攻撃者がバックエンド自身のアドレスを見つけて、入口を通らず直接呼び出します。"],
    novel: ["ルールにない新しい手口が届く", "ゲートキーパーのルールにまだない手口の要求が届きます。入口の検査の限界を確認します。"],
  } satisfies Record<Scenario, [string, string]>,
  backendLabel: "ゲートキーパー側のバックエンドの公開範囲",
  backends: {
    private: "非公開（ゲートキーパーからだけ到達できる）",
    public: "公開のまま（入口を作っただけ）",
  } satisfies Record<Backend, string>,
  intro: "どちらも同じ順番で同じ要求が届きます。違いは、公開された入口でゲートキーパーが先に検査するかどうかです。",
  without: "バックエンドを直接公開",
  withPattern: "ゲートキーパーが検査して転送",
  withoutHint: "バックエンドがインターネットに公開されていて、すべての要求がそのまま届きます。",
  withHint: "公開された入口のゲートキーパーが認証と検証を行い、通過した要求だけを内部のバックエンドへ転送します。",
  client: "クライアント",
  clientRole: "正当な利用者や攻撃者",
  gatekeeper: "ゲートキーパー",
  gatekeeperRole: "認証・検証・遮断だけを行い、業務処理はしない",
  backend: "バックエンド",
  backendRole: "業務処理とデータへのアクセスを担う",
  exposure: "公開範囲",
  exposed: "インターネットに公開",
  hidden: "非公開ネットワーク",
  leftPublic: "公開のまま",
  lastRequest: "直近の要求",
  none: "なし",
  kinds: {
    valid: "正当な要求",
    badToken: "無効なトークンの要求",
    injection: "不正な入力（SQL インジェクション）を含む要求",
    malformed: "形式が不正な要求",
    novel: "ルールにない新しい手口の要求",
  } satisfies Record<Kind, string>,
  routes: { gateway: "公開アドレス宛て", direct: "バックエンドへ直接" },
  directPath: "バックエンドへの直接の呼び出し",
  describe: (kind: string, route: string) => `${kind}（${route}）`,
  outcomes: {
    served: "処理された",
    exposed: "不正な要求がバックエンドに到達",
    rejected: "入口で拒否",
    blocked: "ネットワークで遮断",
  } satisfies Record<Outcome, string>,
  captions: {
    served: {
      without: "正当な要求がバックエンドに届き、処理されました。",
      with: "ゲートキーパーの検査を通り、正当な要求がバックエンドへ転送されて処理されました。",
    },
    exposedWithout: "不正な要求がバックエンドに直接届きました。防ぐ役目はバックエンド自身に残ります。",
    exposedNovel: "既存のルールに一致せず入口を通過し、不正な要求がバックエンドに届きました。バックエンドでの入力検証も必要です。",
    exposedDirect: "入口を迂回して、公開のままのバックエンドに直接届きました。",
    rejected: {
      badToken: "ゲートキーパーがトークンを検証して拒否しました。バックエンドには届いていません。",
      injection: "ゲートキーパー（WAF）が不正な入力を検出して拒否しました。バックエンドには届いていません。",
      malformed: "ゲートキーパーが形式の検証で拒否しました。バックエンドには届いていません。",
    },
    blocked: "バックエンドは非公開ネットワークにあるため、直接の接続は届きませんでした。",
  },
  stepLog: "このレーンの操作履歴",
  metrics: { reached: "バックエンドに届いた要求", harmful: "届いた不正な要求", stopped: "バックエンドの前で止めた要求" },
  ready: "未開始",
  observationTitle: "要点",
  observationReady: "「再生」か「1ステップ」で、同じ要求列を2つの構成で追います。",
  keyPoint: "公開される入口と、業務処理を行うバックエンドを分け、入口で検査するのがこのパターンの要点です。",
  observation: (scenario: Scenario, backend: Backend, harmfulWithout: number, harmfulWith: number) => {
    const head = `同じ要求列で、バックエンドに届いた不正な要求は、直接公開が ${harmfulWithout} 件、ゲートキーパーありが ${harmfulWith} 件でした。`;
    if (scenario === "direct") {
      return backend === "private"
        ? `${head} バックエンドを非公開にしているので、入口を迂回した呼び出しも届きません。`
        : `${head} 入口を作っても、バックエンドが公開のままだと迂回されます。バックエンドはゲートキーパーからだけ到達できるようにします。`;
    }
    return scenario === "novel"
      ? `${head} ルールにない手口は入口を通過します。ゲートキーパーだけに頼らず、バックエンドでも入力を検証します。`
      : `${head} 入口で認証・検証・遮断するので、バックエンドは正当な要求の処理に専念できます。`;
  },
};

const en: typeof ja = {
  scenarioLabel: "Request flow",
  scenarios: {
    mixed: ["Valid and malicious requests mix", "Valid requests arrive at the public address together with requests that have an invalid token, malicious input, or a broken format."],
    direct: ["Callers bypass the front door", "An attacker finds the backend's own address and calls it directly instead of going through the front door."],
    novel: ["A new attack technique arrives", "A request using a technique the gatekeeper's rules do not know yet arrives. See the limit of checking at the front door."],
  },
  backendLabel: "Reachability of the backend behind the gatekeeper",
  backends: {
    private: "Private (reachable only from the gatekeeper)",
    public: "Left public (only a front door was added)",
  },
  intro: "Both lanes receive the same requests in the same order. The difference is whether a gatekeeper checks them first at the public front door.",
  without: "Backend exposed directly",
  withPattern: "A gatekeeper checks, then forwards",
  withoutHint: "The backend is exposed to the internet, so every request reaches it as is.",
  withHint: "A gatekeeper at the public front door authenticates and validates, and forwards only requests that pass to the internal backend.",
  client: "Client",
  clientRole: "Valid users or attackers",
  gatekeeper: "Gatekeeper",
  gatekeeperRole: "Only authenticates, validates, and blocks; no business logic",
  backend: "Backend",
  backendRole: "Runs business logic and accesses data",
  exposure: "Exposure",
  exposed: "exposed to the internet",
  hidden: "private network",
  leftPublic: "left public",
  lastRequest: "Latest request",
  none: "none",
  kinds: {
    valid: "A valid request",
    badToken: "A request with an invalid token",
    injection: "A request with malicious input (SQL injection)",
    malformed: "A malformed request",
    novel: "A request using a new technique the rules do not know",
  },
  routes: { gateway: "to the public address", direct: "straight to the backend" },
  directPath: "Direct calls to the backend",
  describe: (kind, route) => `${kind} (${route})`,
  outcomes: {
    served: "processed",
    exposed: "malicious request reached the backend",
    rejected: "rejected at the front door",
    blocked: "blocked by the network",
  },
  captions: {
    served: {
      without: "The valid request reached the backend and was processed.",
      with: "The valid request passed the gatekeeper's checks, was forwarded to the backend, and was processed.",
    },
    exposedWithout: "The malicious request reached the backend directly. Stopping it is left to the backend itself.",
    exposedNovel: "It matched no existing rule, passed the front door, and reached the backend. The backend must validate input too.",
    exposedDirect: "It skipped the front door and reached the backend directly, which was left public.",
    rejected: {
      badToken: "The gatekeeper validated the token and rejected the request. It did not reach the backend.",
      injection: "The gatekeeper (WAF) detected the malicious input and rejected it. It did not reach the backend.",
      malformed: "The gatekeeper rejected it during format validation. It did not reach the backend.",
    },
    blocked: "The backend sits on a private network, so the direct connection could not reach it.",
  },
  stepLog: "Operations in this lane",
  metrics: { reached: "Requests that reached the backend", harmful: "Malicious requests that got through", stopped: "Requests stopped before the backend" },
  ready: "Not started",
  observationTitle: "Key point",
  observationReady: "Press Play or Next step to follow the same requests through both setups.",
  keyPoint: "Separate the public front door from the backend that does the business work, and check requests at the door: that is the point of the pattern.",
  observation: (scenario, backend, harmfulWithout, harmfulWith) => {
    const head = `For the same requests, malicious ones that reached the backend: ${harmfulWithout} when exposed directly, ${harmfulWith} with a gatekeeper.`;
    if (scenario === "direct") {
      return backend === "private"
        ? `${head} The backend is private, so calls that skip the front door cannot reach it.`
        : `${head} A front door does not help if the backend stays public, because callers bypass it. Make the backend reachable only from the gatekeeper.`;
    }
    return scenario === "novel"
      ? `${head} A technique the rules do not know passes the front door. Do not rely on the gatekeeper alone; validate input in the backend too.`
      : `${head} Authentication, validation, and blocking happen at the front door, so the backend can focus on valid requests.`;
  },
};

export const copy = { ja, en } satisfies Record<Language, typeof ja>;
export type GatekeeperCopy = typeof ja;

export function caption(text: GatekeeperCopy, { kind, route }: Request, outcome: Outcome, name: "without" | "with") {
  const { captions } = text;
  switch (outcome) {
    case "served": return captions.served[name];
    case "rejected": return captions.rejected[kind === "badToken" || kind === "malformed" ? kind : "injection"];
    case "blocked": return captions.blocked;
    case "exposed":
      if (name === "without") return captions.exposedWithout;
      return route === "direct" ? captions.exposedDirect : captions.exposedNovel;
  }
}
