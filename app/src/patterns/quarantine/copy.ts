import type { Language } from "../../app/language";
import type { Lane, Outcome, QuarantineEvent, Scenario } from "./model";

const ja = {
  scenarioLabel: "届く成果物",
  scenarios: {
    mixed: ["感染したものが混ざっている", "外部から届く3つの成果物のうち、1つは感染しています。検査で見つけられます。"],
    clean: ["すべて問題がない", "届く3つの成果物はすべて問題がありません。検疫が余計な待ちを生むだけかを確かめます。"],
    late: ["あとから脅威が分かる", "届いた時点では検査で見つけられない感染が1つあります。後で検出の定義が更新されたときに何が起きるかを比べます。"],
  } satisfies Record<Scenario, [string, string]>,
  intro: "外部から届くファイル、パッケージ、コンテナー イメージなどを、どちらも同じ順序で受け取ります。違いは、信頼済みの保管場所へ直接入れるか、いったん隔離して検査してから昇格させるかです。",
  without: "検査せずに直接取り込む",
  withPattern: "隔離して検査してから昇格する",
  withoutHint: "届いた成果物をそのまま信頼済みの保管場所へ入れ、利用側がすぐ使います。",
  withHint: "届いた成果物を検疫領域に隔離し、検査に通ったものだけを信頼済みの保管場所へ昇格します。",
  legend: "デモでは、感染している成果物に「感染」と表示します。",
  routeLegend: "実線は成果物の移動、点線は結果の通知を表します。",
  itemName: (index: number) => `成果物 ${"ABC"[index]}`,
  infected: "感染",
  source: "外部の提供元",
  sourceRole: "信頼できない成果物を渡す",
  quarantine: "検疫領域",
  quarantineRole: "届いたものを隔離し、検査が終わるまで利用させない",
  trusted: "信頼済みの保管場所",
  trustedWithoutRole: "届いたものをそのまま保管し、利用側が使う",
  trustedRole: "検査に通ったものだけを保管し、利用側が使う",
  isolated: "隔離済み",
  isolatedRole: "感染が見つかったものを保管し、利用させない",
  empty: "なし",
  outcomes: { consumed: "利用された", promoted: "昇格して利用", harmed: "感染が通過", held: "隔離中", isolated: "隔離", pulled: "取り戻し", idle: "変化なし" } satisfies Record<Outcome, string>,
  lastEvent: "直前の操作",
  eventNames: {
    arrive: (item: string) => `${item} が届く`,
    scan: (item: string) => `${item} を検査する`,
    update: () => "検出の定義が更新され、保管済みを再検査する",
  },
  events: {
    arrive: {
      consumed: (item: string) => `${item} はそのまま信頼済みの保管場所に入り、利用側がすぐ使いました。`,
      harmed: (item: string) => `${item} は感染していましたが、確認されないまま信頼済みの保管場所に入り、利用側が使ってしまいました。`,
      held: (item: string) => `${item} は検疫領域に隔離されました。検査が終わるまで、利用側は使えません。`,
    },
    scan: {
      idle: () => "検査の段階がないので、何も起きません。",
      promoted: (item: string) => `${item} は検査で問題がなかったので、信頼済みの保管場所へ昇格し、利用側が使えるようになりました。`,
      isolated: (item: string) => `${item} は検査で感染が見つかり、隔離されました。信頼済みの保管場所には入りません。`,
      harmed: (item: string) => `${item} は現在の検出の定義では見つけられず、昇格して使われてしまいました。検査は既知の手口に基づくためです。`,
    },
    update: {
      idle: () => "検疫の仕組みがないので、後から分かった脅威に気づく手段がありません。感染した成果物は使われたままです。",
      pulled: (item: string) => `検出の定義が更新され、保管済みの成果物を再検査したところ、${item} の感染が見つかりました。信頼済みの保管場所から取り出して隔離し、出所の記録から使った側を調べられます。`,
    },
  },
  stepLog: "このレーンの操作履歴",
  metrics: { clean: "使われた無害な成果物", infected: "使われた感染成果物", isolated: "隔離できた感染成果物" },
  ready: "未開始",
  observationTitle: "要点",
  observationReady: "「再生」か「1ステップ」で、同じ成果物の受け取りを2つの方式で追います。",
  keyPoint: "外部から届いたものを信頼済みの領域へ入れる前に隔離して検査するのが、このパターンの要点です。",
  observation: (scenario: Scenario, without: Lane, withPattern: Lane) => {
    switch (scenario) {
      case "mixed": return `直接取り込む方式では感染した成果物が ${without.consumedInfected} 件使われました。検疫では ${withPattern.consumedInfected} 件で、${withPattern.isolated} 件を隔離できました。`;
      case "clean": return `どちらも無害な成果物 ${withPattern.consumedClean} 件を使えました。検疫では、検査が終わるまで利用側が待つことになります。問題がないときの代償は待ち時間です。`;
      case "late": return `届いた時点で見つけられない感染は、検疫でも ${withPattern.consumedInfected} 件使われました。ただし検出の定義の更新後に再検査して取り戻せ、直接取り込む方式では気づけません。検査だけに頼らず、使った側を追える記録も残します。`;
    }
  },
};

const en: typeof ja = {
  scenarioLabel: "Artifacts that arrive",
  scenarios: {
    mixed: ["One of them is infected", "Of the three artifacts that arrive from outside, one is infected. A scan can detect it."],
    clean: ["All of them are fine", "All three artifacts that arrive are fine. See whether quarantine only adds waiting."],
    late: ["A threat is found later", "One artifact is infected in a way a scan cannot detect when it arrives. Compare what happens when detection definitions are updated later."],
  },
  intro: "Both lanes receive the same files, packages, or container images from outside in the same order. The difference is whether they go straight into the trusted store, or are first isolated and scanned and then promoted.",
  without: "Take them in directly without scanning",
  withPattern: "Isolate, scan, then promote",
  withoutHint: "Arriving artifacts go straight into the trusted store, and consumers use them right away.",
  withHint: "Arriving artifacts are isolated in a quarantine area, and only those that pass the scan are promoted to the trusted store.",
  legend: "The demo labels an infected artifact as \"infected\".",
  routeLegend: "Solid lines show artifact transfers; dashed lines illustrate status feedback.",
  itemName: index => `Artifact ${"ABC"[index]}`,
  infected: "infected",
  source: "External source",
  sourceRole: "Hands over untrusted artifacts",
  quarantine: "Quarantine area",
  quarantineRole: "Isolates what arrives and keeps it from being used until the scan finishes",
  trusted: "Trusted store",
  trustedWithoutRole: "Stores whatever arrives, and consumers use it",
  trustedRole: "Stores only what passed the scan, and consumers use it",
  isolated: "Isolated",
  isolatedRole: "Holds what was found infected and keeps it from being used",
  empty: "none",
  outcomes: { consumed: "Used", promoted: "Promoted and used", harmed: "Infection got through", held: "Held", isolated: "Isolated", pulled: "Pulled back", idle: "No change" },
  lastEvent: "Last action",
  eventNames: {
    arrive: item => `${item} arrives`,
    scan: item => `Scan ${item}`,
    update: () => "Detection definitions update and stored artifacts are scanned again",
  },
  events: {
    arrive: {
      consumed: item => `${item} goes straight into the trusted store, and consumers use it right away.`,
      harmed: item => `${item} was infected, but it went into the trusted store unchecked and consumers used it.`,
      held: item => `${item} is isolated in the quarantine area. Consumers cannot use it until the scan finishes.`,
    },
    scan: {
      idle: () => "There is no scanning stage, so nothing happens.",
      promoted: item => `${item} passed the scan, so it is promoted to the trusted store and consumers can use it.`,
      isolated: item => `The scan found ${item} infected and it is isolated. It does not enter the trusted store.`,
      harmed: item => `The current detection definitions cannot find ${item}, so it was promoted and used. Scans are based on known techniques.`,
    },
    update: {
      idle: () => "Without quarantine there is no way to notice a threat that becomes known later. The infected artifact stays in use.",
      pulled: item => `Detection definitions updated and the stored artifacts were scanned again, which found ${item} infected. It is taken out of the trusted store and isolated, and the provenance record lets you find who used it.`,
    },
  },
  stepLog: "Operations in this lane",
  metrics: { clean: "Fine artifacts used", infected: "Infected artifacts used", isolated: "Infected artifacts isolated" },
  ready: "Not started",
  observationTitle: "Key point",
  observationReady: "Press Play or Next step to follow the same arriving artifacts through both approaches.",
  keyPoint: "Isolating and scanning what arrives from outside before it enters the trusted area is the point of the pattern.",
  observation: (scenario, without, withPattern) => {
    switch (scenario) {
      case "mixed": return `The direct approach used ${without.consumedInfected} infected artifact. Quarantine used ${withPattern.consumedInfected} and isolated ${withPattern.isolated}.`;
      case "clean": return `Both used all ${withPattern.consumedClean} fine artifacts. With quarantine, consumers wait until the scan finishes: the price when nothing is wrong is waiting time.`;
      case "late": return `An infection that cannot be found on arrival was used even with quarantine (${withPattern.consumedInfected}). But scanning again after the definitions updated pulled it back, which the direct approach cannot notice. Do not rely on the scan alone; keep a record that shows who used it.`;
    }
  },
};

export const copy = { ja, en } satisfies Record<Language, typeof ja>;
export type QuarantineCopy = typeof ja;

export function eventName(text: QuarantineCopy, event: QuarantineEvent) {
  return event.kind === "update" ? text.eventNames.update() : text.eventNames[event.kind](text.itemName(event.item));
}

export function caption(text: QuarantineCopy, event: QuarantineEvent, lane: Lane) {
  const item = text.itemName(lane.touched ?? 0);
  const { outcome } = lane;
  switch (event.kind) {
    case "arrive": return outcome === "harmed" ? text.events.arrive.harmed(item) : outcome === "held" ? text.events.arrive.held(item) : text.events.arrive.consumed(item);
    case "scan": return outcome === "idle" ? text.events.scan.idle() : outcome === "isolated" ? text.events.scan.isolated(item) : outcome === "harmed" ? text.events.scan.harmed(item) : text.events.scan.promoted(item);
    case "update": return outcome === "pulled" ? text.events.update.pulled(item) : text.events.update.idle();
  }
}
