import type { Language } from "../../app/language";
import type { Narration, SliceId, SliceState } from "./model";

export type StranglerCopy = {
  title: string;
  purpose: string;
  slicesLabel: string;
  slicesHint: string;
  defectLabel: string;
  defectNone: string;
  defectHint: (defective: boolean) => string;
  instructions: string;
  trafficLegend: string;
  without: string;
  withFacade: string;
  withoutNote: string;
  withNote: string;
  users: [name: string, role: string];
  switchNode: [name: string, role: string];
  facadeNode: [name: string, role: string];
  legacy: string;
  newSystem: string;
  sliceNames: Record<SliceId, string>;
  tableHeading: string;
  trafficShare: (share: number) => string;
  routes: { legacy: string; new: string };
  sliceStates: Record<SliceState, string>;
  metrics: { newShare: string; impacted: string; rolledBack: string };
  observation: string;
  narrate: (narration: Narration, names: readonly string[]) => { without: string; withFacade: string };
  lesson: (hasDefect: boolean) => string;
};

export const copy = {
  ja: {
    title: "ストラングラーフィグの比較",
    purpose: "レガシーの EC アプリを、機能（スライス）ごとに新システムへ移します。すべてを一度に切り替える場合と、ファサードが機能ごとに振り分けながら少しずつ移す場合を、同じ条件で比べます。",
    slicesLabel: "移行する機能の数",
    slicesHint: "商品カタログ・カート・チェックアウト・レポートの順に増えます",
    defectLabel: "不具合を含む機能",
    defectNone: "なし",
    defectHint: defective => defective
      ? "選んだ機能は、新システムへ切り替えた時点で不具合が見つかります。"
      : "不具合がない場合は、どちらも最後は新システムが100%を処理します。",
    instructions: "「1ステップ」で、機能を1つずつ移す様子を進めます。設定を変えるとステップ0に戻ります。",
    trafficLegend: "実線はリクエスト、破線はレスポンスです。粒は機能ごとの経路を示し、数は割合を表しません。アニメーションをオフにしても表で状態を確認できます。",
    without: "一括切り替え（ビッグバン）",
    withFacade: "ストラングラーフィグ（ファサード）",
    withoutNote: "すべての機能が揃ってから、一度に新システムへ切り替えます。",
    withNote: "ファサードが機能ごとにレガシーか新システムへ振り分け、移行済みの機能を増やします。",
    users: ["利用者", "全リクエスト"],
    switchNode: ["一括の切り替え", "全機能を同時に"],
    facadeNode: ["ファサード", "ルーティング表で振り分け"],
    legacy: "レガシー",
    newSystem: "新システム",
    sliceNames: { catalog: "商品カタログ", cart: "カート", checkout: "チェックアウト", reports: "レポート" },
    tableHeading: "機能ごとの振り分け",
    trafficShare: share => `リクエストの${share}%`,
    routes: { legacy: "→ レガシー", new: "→ 新システム" },
    sliceStates: {
      legacy: "レガシーで稼働",
      live: "新システムで稼働",
      defective: "不具合あり",
      rolledBack: "レガシーへ切り戻し済み",
    },
    metrics: { newShare: "新システムが処理する割合", impacted: "不具合が届いた割合（最大）", rolledBack: "切り戻した機能の数" },
    observation: "ここに注目",
    narrate: ({ facade, bigBang }, names) => {
      const name = names[facade.slice - 1] ?? "";
      const facadeText = facade.kind === "start"
        ? "ファサードは全リクエストをレガシーへ渡しています。まだ何も移していません。"
        : facade.kind === "rollback"
          ? `ファサードで${name}のルートだけをレガシーへ戻しました。${facade.othersOnNew > 0 ? `移行済みの他の${facade.othersOnNew}機能は新システムのままです。` : "ほかに移行済みの機能はありません。"}`
          : facade.defective
            ? `${name}（リクエストの${facade.share}%）を新システムへ切り替えたところ、不具合が見つかりました。`
            : `${name}（リクエストの${facade.share}%）を新システムへ切り替えました。ルーティング表の1行を変えるだけです。`;
      const bigBangText = bigBang.phase === "waiting"
        ? bigBang.step === 0
          ? "全機能が新システムで揃うまで、レガシーが全リクエストを処理します。"
          : "全機能が揃うまで切り替えません。まだレガシーが処理しています。"
        : bigBang.phase === "cutover"
          ? bigBang.defect > 0
            ? `全${bigBang.total}機能を一度に切り替えました。${names[bigBang.defect - 1]}の不具合が、リクエストの${bigBang.share}%に届きます。`
            : `全${bigBang.total}機能を一度に新システムへ切り替えました。`
          : `全${bigBang.total}機能をまとめて元に戻します。正常だった${bigBang.total - 1}機能も新システムから外れます。`;
      return { without: bigBangText, withFacade: facadeText };
    },
    lesson: hasDefect => hasDefect
      ? "不具合が届く割合は、どちらもその機能の割合です。違いは戻す範囲で、ファサードなら不具合のある機能だけを戻し、正常な機能は新システムに残せます。"
      : "不具合がなければ、どちらも最後は同じ結果になります。違いは、問題が起きたときに戻せる範囲と、1機能ずつ確かめながら進められることです。",
  },
  en: {
    title: "Strangler Fig comparison",
    purpose: "Move a legacy e-commerce app to a new system one feature (slice) at a time. Compare switching everything at once with a facade that routes each feature while you migrate gradually, under the same conditions.",
    slicesLabel: "Features to migrate",
    slicesHint: "Grows in the order catalog, cart, checkout, and reports",
    defectLabel: "Feature with a defect",
    defectNone: "None",
    defectHint: defective => defective
      ? "The defect appears as soon as the chosen feature is switched to the new system."
      : "Without a defect, both approaches end with the new system serving 100%.",
    instructions: "“Step” moves the migration forward one feature at a time. Changing a setting returns to step 0.",
    trafficLegend: "Solid lines are requests and dashed lines are responses. Dots show each feature's route, not traffic volume. The table shows the state when animation is off.",
    without: "Big-bang cutover",
    withFacade: "Strangler Fig (facade)",
    withoutNote: "Wait until every feature is ready, then switch everything to the new system at once.",
    withNote: "A facade routes each feature to legacy or the new system and grows the set of migrated features.",
    users: ["Users", "All requests"],
    switchNode: ["Cutover switch", "All features at once"],
    facadeNode: ["Facade", "Routes by a routing table"],
    legacy: "Legacy",
    newSystem: "New system",
    sliceNames: { catalog: "Catalog", cart: "Cart", checkout: "Checkout", reports: "Reports" },
    tableHeading: "Routing per feature",
    trafficShare: share => `${share}% of requests`,
    routes: { legacy: "→ Legacy", new: "→ New system" },
    sliceStates: {
      legacy: "Running on legacy",
      live: "Running on the new system",
      defective: "Defective",
      rolledBack: "Routed back to legacy",
    },
    metrics: { newShare: "Served by the new system", impacted: "Reached by the defect (peak)", rolledBack: "Features rolled back" },
    observation: "What to notice",
    narrate: ({ facade, bigBang }, names) => {
      const name = names[facade.slice - 1] ?? "";
      const facadeText = facade.kind === "start"
        ? "The facade passes every request to legacy. Nothing has moved yet."
        : facade.kind === "rollback"
          ? `The facade routes only ${name} back to legacy. ${facade.othersOnNew > 0 ? `The other ${facade.othersOnNew} migrated ${facade.othersOnNew === 1 ? "feature stays" : "features stay"} on the new system.` : "No other feature has migrated yet."}`
          : facade.defective
            ? `${name} (${facade.share}% of requests) moved to the new system and a defect showed up.`
            : `${name} (${facade.share}% of requests) moved to the new system. It takes one change to the routing table.`;
      const bigBangText = bigBang.phase === "waiting"
        ? bigBang.step === 0
          ? "Legacy serves every request until all features are ready on the new system."
          : "No cutover until every feature is ready. Legacy still serves the requests."
        : bigBang.phase === "cutover"
          ? bigBang.defect > 0
            ? `All ${bigBang.total} features switched at once. The defect in ${names[bigBang.defect - 1]} reaches ${bigBang.share}% of requests.`
            : `All ${bigBang.total} features switched to the new system at once.`
          : `All ${bigBang.total} features are reverted together. The ${bigBang.total - 1} healthy ${bigBang.total - 1 === 1 ? "feature leaves" : "features leave"} the new system too.`;
      return { without: bigBangText, withFacade: facadeText };
    },
    lesson: hasDefect => hasDefect
      ? "The share of requests the defect reaches is the same in both: that feature’s share. What differs is the scope of the rollback. With a facade you route back only the defective feature and keep the healthy ones on the new system."
      : "Without a defect both end with the same result. The difference is how much you can undo when something goes wrong, and that you can verify one feature at a time.",
  },
} satisfies Record<Language, StranglerCopy>;
