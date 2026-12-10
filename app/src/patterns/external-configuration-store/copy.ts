import type { Language } from "../../app/language";
import { baseline, badValue } from "./model";
import type { ConfigEvent, Lane, Scenario } from "./model";

const ja = {
  setting: "RequestTimeout",
  seconds: (value: number) => `${value} 秒`,
  scenarioLabel: "変更のシナリオ",
  scenarios: {
    change: ["設定値を変更する", `RequestTimeout を ${baseline} 秒から 45 秒に変更し、全インスタンスに反映します。`],
    bad: ["誤った値を公開して戻す", `誤って RequestTimeout を ${badValue} 秒にしてしまい、最初のインスタンスで失敗を確認して元の値に戻します。`],
  } satisfies Record<Scenario, [string, string]>,
  instancesLabel: "アプリのインスタンス数",
  intro: "どちらも同じ運用者が同じ設定を変更します。違いは、設定がアプリのパッケージの中にあるか、アプリの外の構成ストアにあるかです。",
  without: "設定をパッケージに同梱",
  withStore: "外部構成ストアから読み込む",
  withoutHint: "設定を変えるたびにパッケージを作り直して配置し、インスタンスを再起動します。",
  withHint: "設定を構成ストアで更新します。実行中のアプリは再起動せずに新しい値を読み込みます。",
  operator: "運用者",
  operatorRole: "設定を変更する人",
  withoutSource: (revision: number): [string, string, string] => ["パッケージ", `#${revision + 1}`, "設定を同梱した成果物"],
  withSource: (revision: number): [string, string, string] => ["構成ストア", `v${revision + 1}`, "版を管理する中央の保管先"],
  instance: (index: number) => `インスタンス ${index + 1}`,
  instances: "アプリのインスタンス",
  restarted: "再起動した",
  refreshed: "再起動なしで更新",
  failing: "要求が失敗中",
  current: "動作中",
  edit: {
    without: (value: number, revision: number) => `設定を ${value} 秒に変更し、パッケージ #${revision + 1} をビルドします。`,
    with: (value: number, revision: number) => `ストアの値を ${value} 秒に更新し、版 v${revision + 1} として保存します。ビルドは不要です。`,
  },
  fix: {
    without: (value: number, revision: number) => `誤りを直して ${value} 秒に戻し、パッケージ #${revision + 1} をビルドし直します。`,
    with: (value: number, revision: number) => `ストアの値を ${value} 秒に戻し、版 v${revision + 1} として保存します。`,
  },
  apply: {
    without: (index: number, value: number) => `インスタンス ${index + 1} に新しいパッケージを配置して再起動します（${value} 秒）。`,
    with: (index: number, value: number) => `インスタンス ${index + 1} が更新を検出し、再起動せずに ${value} 秒を読み込みます。`,
  },
  badNotice: "0 秒ではすぐ時間切れになり、要求が失敗します。",
  stepLog: "このレーンの操作履歴",
  metrics: {
    without: { revisions: "ビルドしたパッケージ" },
    with: { revisions: "保存した設定の版" },
    restarts: "再起動",
    updated: "最新値のインスタンス",
  },
  ready: "未開始",
  observationTitle: "要点",
  observationReady: "「再生」か「1ステップ」で、同じ設定変更を2つの方式で追います。",
  observation: (restartsWithout: number, scenario: Scenario) => scenario === "bad"
    ? `誤りを直すのに、パッケージ方式はビルドと再起動（${restartsWithout} 回）が必要でした。ストア方式は値を戻すだけです。どちらも、誤った値の影響は最初のインスタンスで止められました。`
    : `パッケージ方式は ${restartsWithout} 回の再起動が必要でした。ストア方式は設定だけを更新し、再起動は 0 回です。`,
  keyPoint: "設定の変更を、アプリのリリースから切り離すのがこのパターンの要点です。",
};

const en: typeof ja = {
  setting: "RequestTimeout",
  seconds: value => `${value} s`,
  scenarioLabel: "Change scenario",
  scenarios: {
    change: ["Change a setting", `Change RequestTimeout from ${baseline} s to 45 s on every instance.`],
    bad: ["Publish a bad value and roll back", `RequestTimeout is mistakenly set to ${badValue} s. The first instance fails, so the value is restored.`],
  },
  instancesLabel: "App instances",
  intro: "In both lanes the same operator changes the same setting. The difference is whether the setting lives inside the app package or in a configuration store outside it.",
  without: "Settings bundled in the package",
  withStore: "Read from an external configuration store",
  withoutHint: "Every setting change rebuilds and redeploys the package and restarts the instances.",
  withHint: "The setting is updated in the configuration store. Running apps load the new value without restarting.",
  operator: "Operator",
  operatorRole: "Changes the setting",
  withoutSource: revision => ["Package", `#${revision + 1}`, "Build output with the settings inside"],
  withSource: revision => ["Configuration store", `v${revision + 1}`, "Central, versioned home for settings"],
  instance: index => `Instance ${index + 1}`,
  instances: "App instances",
  restarted: "restarted",
  refreshed: "updated, no restart",
  failing: "requests failing",
  current: "running",
  edit: {
    without: (value, revision) => `The setting becomes ${value} s and package #${revision + 1} is built.`,
    with: (value, revision) => `The store value is updated to ${value} s and saved as version v${revision + 1}. No build is needed.`,
  },
  fix: {
    without: (value, revision) => `The mistake is fixed (${value} s) and package #${revision + 1} is built again.`,
    with: (value, revision) => `The store value is set back to ${value} s and saved as version v${revision + 1}.`,
  },
  apply: {
    without: (index, value) => `The new package is deployed to instance ${index + 1}, which restarts (${value} s).`,
    with: (index, value) => `Instance ${index + 1} detects the change and loads ${value} s without restarting.`,
  },
  badNotice: "With 0 s every call times out immediately, so requests fail.",
  stepLog: "Operations in this lane",
  metrics: {
    without: { revisions: "Packages built" },
    with: { revisions: "Setting versions saved" },
    restarts: "Restarts",
    updated: "Instances on the latest value",
  },
  ready: "Not started",
  observationTitle: "Key point",
  observationReady: "Press Play or Next step to follow the same change through both approaches.",
  observation: (restartsWithout, scenario) => scenario === "bad"
    ? `Fixing the mistake needed a rebuild and restarts (${restartsWithout}) with the package. With the store, the value was simply restored. In both lanes the bad value was stopped at the first instance.`
    : `The package approach needed ${restartsWithout} restarts. The store approach updated only the setting, with 0 restarts.`,
  keyPoint: "Decouple configuration changes from application releases: that is the point of the pattern.",
};

export const copy = { ja, en } satisfies Record<Language, typeof ja>;
export type ConfigCopy = typeof ja;

export function caption(text: ConfigCopy, event: ConfigEvent, name: "without" | "with", lane: Lane) {
  switch (event.kind) {
    case "edit": return text.edit[name](event.value, lane.revisions);
    case "fix": return text.fix[name](event.value, lane.revisions);
    case "apply": return text.apply[name](event.index, lane.instances[event.index]);
  }
}
