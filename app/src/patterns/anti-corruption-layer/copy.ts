import type { Language } from "../../app/language";
import type { AclPhase, BoundaryState, ConsumerId, FeatureState, LegacyChange, Payload } from "./model";

type PayloadLabels = Record<Payload["kind"], string>;

export type AclCopy = {
  title: string;
  purpose: string;
  scenario: string;
  changes: Record<LegacyChange, [name: string, description: string]>;
  features: string;
  featuresHint: string;
  instructions: string;
  without: string;
  withLayer: string;
  withoutNote: string;
  withNote: string;
  newService: [name: string, role: string];
  layer: [name: string, role: string];
  legacy: [name: string, role: string];
  boundary: Record<BoundaryState, string>;
  newServiceBroken: (count: number) => string;
  directTrack: string;
  sceneLegend: string;
  directPayloads: { request: string; response: string };
  payloads: PayloadLabels;
  changedField: string;
  idle: string;
  featureNames: Record<ConsumerId, string>;
  reads: string;
  featureStates: Record<FeatureState, string>;
  metrics: { spots: string; broken: string; edited: string };
  observation: string;
  phaseSummary: Record<AclPhase, string>;
  outcome: (phase: AclPhase, change: LegacyChange, broken: number) => string;
  lesson: string;
};

export const copy = {
  ja: {
    title: "腐敗防止レイヤー（ACL）の比較",
    purpose: "新しい注文サービスが、レガシーの注文システムから注文を1件取得します。業務コードがレガシーの項目名やコード値を直接扱う場合と、変換層（腐敗防止レイヤー）が業務モデルとの間で翻訳する場合を、同じ操作で比べます。",
    scenario: "レガシー側の変化",
    changes: {
      stable: ["変更なし", "レガシーの形式は変わりません。変換層があっても、取得そのものの結果は同じです。"],
      renamed: ["項目名の変更（CUST_NM → CUSTOMER_NAME）", "レガシーが顧客名の項目名を変えます。顧客名を読む機能が影響を受けます。"],
      "status-added": ["状態コードの追加（ORD_ST に \"07\"）", "レガシーが新しい状態コード \"07\"（出荷待ち）を返し始めます。状態を読む機能が影響を受けます。"],
    },
    features: "注文を使う新機能の数",
    featuresHint: "注文一覧・請求書・配送通知・売上レポートの順に増えます",
    instructions: "「1ステップ」で、要求 → 応答 → 新機能での利用 →（変化がある場合）レガシーの変更 → 修正の順に進みます。設定を変えるとステップ0に戻ります。",
    without: "変換層なし",
    withLayer: "腐敗防止レイヤーあり",
    withoutNote: "新機能の業務コードがレガシーの形式を直接読みます。",
    withNote: "業務コードは業務モデルだけを読み、レガシーの形式は ACL が受け持ちます。",
    newService: ["新サービス", "業務モデル"],
    layer: ["腐敗防止レイヤー", "モデルを変換"],
    legacy: ["レガシーシステム", "旧モデル"],
    boundary: { idle: "待機中", translating: "変換中", failed: "変換に失敗（1 か所）", updated: "変換規則を修正済み" },
    newServiceBroken: count => `壊れた機能: ${count} 件`,
    directTrack: "直接呼び出し（レガシーの形式のまま）",
    sceneLegend: "実線は要求、破線は応答。緑は業務モデル、黄はレガシー形式です。アニメーションをオフにすると移動は表示されません。",
    directPayloads: { request: "業務コードが組み立てたレガシー形式の要求", response: "業務コードがそのまま受け取るレガシー形式の応答" },
    payloads: {
      domainRequest: "新サービスの要求（業務モデル）",
      legacyRequest: "ACL がレガシー形式へ変換した要求",
      legacyResponse: "レガシーの応答（旧形式）",
      domainResponse: "ACL が変換して返す業務モデルのレコード",
      rejected: "ACL が想定外の入力を検出し、変換を中止しました。業務コードには何も渡しません。",
    },
    changedField: "変更",
    idle: "「1ステップ」で開始します。",
    featureNames: { orders: "注文一覧", invoice: "請求書", shipping: "配送通知", report: "売上レポート" },
    reads: "読む項目",
    featureStates: { waiting: "待機中", working: "正常", broken: "壊れた", fixed: "修正済み", shielded: "影響なし" },
    metrics: { spots: "旧形式を知るコード箇所", broken: "壊れた業務コード", edited: "修正したコード箇所" },
    observation: "ここに注目",
    phaseSummary: {
      ready: "まだ何も送っていません。",
      request: "要求を送信します。",
      response: "レガシーが応答します。",
      use: "新機能が注文を使います。",
      change: "レガシーの形式が変わりました。",
      fix: "修正を適用しました。",
    },
    outcome: (phase, change, broken) => {
      switch (phase) {
        case "ready": return "新サービスから注文を1件取得するところから始めます。左は変換層なし、右は ACL ありです。";
        case "request": return "変換層がなければ、業務コードが ORD_NO のようなレガシー形式の要求を自分で作ります。ACL があれば、業務モデルの要求を ACL がレガシー形式へ翻訳します。";
        case "response": return "レガシーの応答は CUST_NM、ORD_ST \"03\"、AMT \"001250\" のように読み解きが必要です。ACL があれば、顧客名・状態（shipped）・金額（12.50）などの業務モデルへ変換してから返します。";
        case "use": return "どちらも注文を使えますが、左では各機能がレガシーの項目名とコード値を知っている必要があります。右ではレガシーの知識が ACL の1か所に集まっています。";
        case "change": return change === "renamed"
          ? `顧客名の項目名が変わりました。左では顧客名を読む ${broken} 件の機能が壊れます。右では ACL だけが失敗し、業務コードは壊れません。`
          : `新しい状態コード "07" が届きました。左では状態を読む ${broken} 件の機能が想定外の値を受け取ります。右では ACL だけが未知のコードを検出し、業務コードは壊れません。`;
        case "fix": return change === "renamed"
          ? "左は壊れた機能を1件ずつ直します。右は ACL の変換規則を1か所直すだけで、業務コードに渡るレコードの形は変わりません。"
          : "左は状態を読む機能を1件ずつ直します。右は ACL が \"07\" を既存の業務上の状態 processing へ対応づけるだけで、業務コードは変わりません。";
      }
    },
    lesson: "レガシーの変更を吸収する場所が、ACL の1か所に限られることが要点です。",
  },
  en: {
    title: "Anti-Corruption Layer (ACL) comparison",
    purpose: "A new order service fetches one order from a legacy order system. Compare business code that handles legacy field names and codes directly with a translation layer (the anti-corruption layer) that translates to and from the business model, under the same operation.",
    scenario: "Change on the legacy side",
    changes: {
      stable: ["No change", "The legacy format does not change. The fetch itself gives the same result with or without the layer."],
      renamed: ["Field renamed (CUST_NM → CUSTOMER_NAME)", "The legacy system renames the customer name field. Features that read the customer name are affected."],
      "status-added": ["Status code added (\"07\" in ORD_ST)", "The legacy system starts returning a new status code \"07\" (awaiting dispatch). Features that read the status are affected."],
    },
    features: "New features that use orders",
    featuresHint: "Added in this order: order list, invoice, shipping notice, sales report",
    instructions: "Each “Next step” moves through request → response → use by the features → (if the legacy side changes) the legacy change → the fix. Changing a setting returns to step 0.",
    without: "Without a translation layer",
    withLayer: "With an anti-corruption layer",
    withoutNote: "The business code of each new feature reads the legacy format directly.",
    withNote: "Business code reads only the business model; the ACL owns the legacy format.",
    newService: ["New service", "Business model"],
    layer: ["Anti-corruption layer", "Translates models"],
    legacy: ["Legacy system", "Legacy model"],
    boundary: { idle: "Idle", translating: "Translating", failed: "Translation failed (1 place)", updated: "Mapping fixed" },
    newServiceBroken: count => `Broken features: ${count}`,
    directTrack: "Direct call (legacy format as-is)",
    sceneLegend: "Solid rail: request; dashed rail: response. Green is the business model and yellow is the legacy format. Movement is hidden when animation is off.",
    directPayloads: { request: "Legacy-format request built by the business code", response: "Legacy-format response received as-is by the business code" },
    payloads: {
      domainRequest: "Request from the new service (business model)",
      legacyRequest: "Request the ACL translated to the legacy format",
      legacyResponse: "Legacy response (legacy format)",
      domainResponse: "Business-model record the ACL returns after translating",
      rejected: "The ACL detected unexpected input and stopped the translation. Nothing is passed to the business code.",
    },
    changedField: "changed",
    idle: "Press “Next step” to start.",
    featureNames: { orders: "Order list", invoice: "Invoice", shipping: "Shipping notice", report: "Sales report" },
    reads: "Reads",
    featureStates: { waiting: "Waiting", working: "OK", broken: "Broken", fixed: "Fixed", shielded: "Unaffected" },
    metrics: { spots: "Code places that know the legacy format", broken: "Broken business code", edited: "Code places edited" },
    observation: "What to notice",
    phaseSummary: {
      ready: "Nothing has been sent yet.",
      request: "The request is sent.",
      response: "The legacy system responds.",
      use: "The new features use the order.",
      change: "The legacy format changed.",
      fix: "The fix is applied.",
    },
    outcome: (phase, change, broken) => {
      switch (phase) {
        case "ready": return "Start by fetching one order from the new service. The left lane has no translation layer; the right lane has an ACL.";
        case "request": return "Without a layer, the business code builds a legacy-format request such as ORD_NO itself. With an ACL, the ACL translates the business-model request into the legacy format.";
        case "response": return "The legacy response needs decoding: CUST_NM, ORD_ST \"03\" and AMT \"001250\". With an ACL, it is translated into the business model (customer name, status shipped, total 12.50) before it is returned.";
        case "use": return "Both lanes can use the order, but on the left every feature must know the legacy field names and codes. On the right, that knowledge lives in one place: the ACL.";
        case "change": return change === "renamed"
          ? `The customer name field was renamed. On the left, ${broken} features that read the customer name break. On the right, only the ACL fails and the business code is not broken.`
          : `A new status code "07" arrived. On the left, ${broken} features that read the status receive a value they did not expect. On the right, only the ACL detects the unknown code and the business code is not broken.`;
        case "fix": return change === "renamed"
          ? "On the left, the broken features are fixed one by one. On the right, one mapping in the ACL is fixed and the record handed to the business code keeps the same shape."
          : "On the left, every feature that reads the status is fixed one by one. On the right, the ACL just maps \"07\" to the existing business status processing and the business code does not change.";
      }
    },
    lesson: "The key point: a legacy change is absorbed in one place, the ACL.",
  },
} satisfies Record<Language, AclCopy>;
