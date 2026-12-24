import type { Language } from "../../app/language";
import type { EdgeEvent, Lane, Scenario } from "./model";

const intervals: Record<number, number> = { 1: 10, 2: 5 };

const ja = {
  scenarioLabel: "オフライン中の出来事",
  scenarios: {
    update: ["構成を更新する", "オフライン中にクラウドで新しい構成 v2 が公開されます。デバイスはいつ、どの版で動くのかを比べます。"],
    reboot: ["デバイスが再起動する", "オフライン中にデバイスが再起動します。クラウドに接続できなくても、ワークロードを開始できるかを比べます。"],
  } satisfies Record<Scenario, [string, string]>,
  outageLabel: "オフラインの長さ",
  cycles: (count: number) => `処理 ${count} 回分`,
  intro: "どちらも同じセンサー処理を現場のデバイスで動かし、同じ時間だけクラウドとの接続が切れます。違いは、構成をデバイスに保存して使うかどうかです。",
  without: "処理のたびにクラウドから構成を取得",
  withPattern: "構成をデバイスに保存して使用",
  withoutHint: "デバイスは構成を保存しません。処理のたびにクラウドから取得するので、接続が切れると処理できません。",
  withHint: "デバイスが構成を保存します。接続が切れても保存した構成で処理し、回復後に差分を同期します。",
  cloud: "クラウド",
  cloudRole: "望ましい構成を公開する",
  desired: "望ましい構成",
  reportedLabel: "デバイスの報告",
  none: "なし",
  edge: "エッジデバイス",
  edgeRole: "現場でワークロードを実行する",
  routeGuide: "黄色は構成の取得要求、緑は応答またはデバイスからの報告、赤は切断による失敗を表します。破線はクラウドからの応答です。",
  workload: "センサー処理",
  running: "実行中",
  stopped: "停止中",
  idle: "未開始",
  linkLabel: "クラウドとの接続",
  linkUp: "接続中",
  linkDown: "切断中",
  inUse: "使用中の構成",
  stale: "未反映（クラウドは新しい版）",
  localCopy: "保存した構成",
  localCopyYes: "あり",
  localCopyNo: "なし",
  config: (version: number) => `v${version}（${intervals[version]} 秒間隔）`,
  events: {
    online: {
      without: (lane: Lane) => `デバイスがクラウドから構成 ${ja.config(lane.cloud)} を取得し、処理を実行しました。`,
      with: (lane: Lane) => `デバイスがクラウドから構成 ${ja.config(lane.cloud)} を取得して処理を実行し、デバイスにも保存しました。`,
    },
    down: {
      without: () => "接続が切れました。構成を取得できないので、処理のたびに失敗します。",
      with: (lane: Lane) => `接続が切れました。保存した構成 ${ja.config(lane.applied ?? 1)} で処理を続けます。`,
    },
    publish: {
      without: (lane: Lane) => `クラウドで構成 ${ja.config(lane.cloud)} が公開されましたが、デバイスには届きません。`,
      with: (lane: Lane) => `クラウドで構成 ${ja.config(lane.cloud)} が公開されましたが、まだデバイスには届きません。`,
    },
    reboot: {
      without: () => "デバイスが再起動しました。クラウドから構成を取得できないため、処理を開始できません。",
      with: (lane: Lane) => `デバイスが再起動しました。保存した構成 ${ja.config(lane.applied ?? 1)} を読み込み、オフラインのまま処理を再開しました。`,
    },
    work: {
      without: () => "構成を取得できず、処理を実行できませんでした。",
      with: (lane: Lane) => `保存した構成 ${ja.config(lane.applied ?? 1)} で処理を実行しました。`,
    },
    up: {
      without: (lane: Lane) => `接続が回復しました。構成 ${ja.config(lane.cloud)} を取得し、処理を再開します。`,
      with: () => "接続が回復しました。クラウドと差分の同期を始めます。",
    },
    sync: {
      without: (lane: Lane) => `構成 ${ja.config(lane.applied ?? 1)} で処理を実行しました。`,
      with: (lane: Lane) => `望ましい構成 ${ja.config(lane.cloud)} を適用して処理を実行し、適用した版をクラウドへ報告しました。`,
    },
  },
  stepLog: "このレーンの操作履歴",
  metrics: { done: "実行できた処理", missed: "実行できなかった処理", inUse: "使用中の構成", restarts: "再起動" },
  ready: "未開始",
  observationTitle: "要点",
  observationReady: "「再生」か「1ステップ」で、同じ接続断を2つの方式で追います。",
  keyPoint: "接続が切れても動き続けられるよう、構成をデバイス側に保存するのがこのパターンの要点です。",
  observation: (scenario: Scenario, missedWithout: number, missedWith: number) => scenario === "update"
    ? `構成をデバイスに保存した方式は、オフライン中も古い構成で処理を続け（実行できなかった処理 ${missedWith} 回）、回復後に新しい構成へ更新しました。クラウド取得の方式は ${missedWithout} 回実行できませんでした。`
    : `構成をデバイスに保存した方式は、再起動後も保存した構成で処理を再開できました（実行できなかった処理 ${missedWith} 回）。クラウド取得の方式は回復まで開始できず、${missedWithout} 回実行できませんでした。`,
};

const en: typeof ja = {
  scenarioLabel: "What happens while offline",
  scenarios: {
    update: ["A configuration update", "While the device is offline, the cloud publishes a new configuration, v2. Compare when and with which version the device runs."],
    reboot: ["The device reboots", "The device reboots while offline. Compare whether the workload can start without reaching the cloud."],
  },
  outageLabel: "Length of the outage",
  cycles: count => `${count} work cycles`,
  intro: "Both lanes run the same sensor workload on a field device and lose the cloud connection for the same time. The difference is whether the device stores the configuration it uses.",
  without: "Fetch configuration from the cloud each cycle",
  withPattern: "Store the configuration on the device",
  withoutHint: "The device stores no configuration. It fetches it from the cloud every cycle, so it cannot work when the connection is lost.",
  withHint: "The device stores the configuration. It keeps working from that copy offline and syncs the difference after reconnecting.",
  cloud: "Cloud",
  cloudRole: "Publishes the desired configuration",
  desired: "Desired configuration",
  reportedLabel: "Reported by device",
  none: "none",
  edge: "Edge device",
  edgeRole: "Runs the workload in the field",
  routeGuide: "Yellow is a configuration request, green is a response or device report, and red is a failed attempt during disconnection. The dashed line carries responses from the cloud.",
  workload: "Sensor workload",
  running: "running",
  stopped: "stopped",
  idle: "not started",
  linkLabel: "Cloud connection",
  linkUp: "connected",
  linkDown: "disconnected",
  inUse: "Configuration in use",
  stale: "not applied (cloud has a newer version)",
  localCopy: "Stored configuration",
  localCopyYes: "yes",
  localCopyNo: "no",
  config: version => `v${version} (${intervals[version]} s interval)`,
  events: {
    online: {
      without: lane => `The device fetches configuration ${en.config(lane.cloud)} from the cloud and does its work.`,
      with: lane => `The device fetches configuration ${en.config(lane.cloud)} from the cloud, does its work, and saves a copy on the device.`,
    },
    down: {
      without: () => "The connection is lost. The device cannot fetch its configuration, so every cycle fails.",
      with: lane => `The connection is lost. The device keeps working with the stored configuration ${en.config(lane.applied ?? 1)}.`,
    },
    publish: {
      without: lane => `Configuration ${en.config(lane.cloud)} is published in the cloud but cannot reach the device.`,
      with: lane => `Configuration ${en.config(lane.cloud)} is published in the cloud but has not reached the device yet.`,
    },
    reboot: {
      without: () => "The device reboots. It cannot fetch its configuration from the cloud, so the workload cannot start.",
      with: lane => `The device reboots. It loads the stored configuration ${en.config(lane.applied ?? 1)} and resumes work while still offline.`,
    },
    work: {
      without: () => "The configuration could not be fetched, so the work was not done.",
      with: lane => `The work ran with the stored configuration ${en.config(lane.applied ?? 1)}.`,
    },
    up: {
      without: lane => `The connection is back. The device fetches configuration ${en.config(lane.cloud)} and resumes work.`,
      with: () => "The connection is back. The device starts syncing the differences with the cloud.",
    },
    sync: {
      without: lane => `The work ran with configuration ${en.config(lane.applied ?? 1)}.`,
      with: lane => `The device applies the desired configuration ${en.config(lane.cloud)}, runs the work, and reports the applied version to the cloud.`,
    },
  },
  stepLog: "Operations in this lane",
  metrics: { done: "Work cycles done", missed: "Work cycles missed", inUse: "Configuration in use", restarts: "Restarts" },
  ready: "Not started",
  observationTitle: "Key point",
  observationReady: "Press Play or Next step to follow the same outage through both approaches.",
  keyPoint: "Storing the configuration on the device so it keeps working when the connection drops is the point of the pattern.",
  observation: (scenario, missedWithout, missedWith) => scenario === "update"
    ? `With the stored configuration, the device kept working on the old version while offline (${missedWith} missed cycles) and moved to the new one after reconnecting. Fetching from the cloud missed ${missedWithout} cycles.`
    : `With the stored configuration, the device resumed from its stored copy after the reboot (${missedWith} missed cycles). Fetching from the cloud could not start until the connection returned and missed ${missedWithout} cycles.`,
};

export const copy = { ja, en } satisfies Record<Language, typeof ja>;
export type EdgeCopy = typeof ja;

export function caption(text: EdgeCopy, event: EdgeEvent, name: "without" | "with", lane: Lane) {
  return text.events[event][name](lane);
}
