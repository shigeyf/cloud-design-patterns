import type { Language } from "../../app/language";
import type { Key, Lane, Scenario, ValetEvent } from "./model";

const ja = {
  scenarioLabel: "出来事",
  scenarios: {
    normal: ["ファイルをアップロードする", "クライアントがファイルを1つアップロードします。データがどこを通るかを比べます。"],
    expired: ["キーの有効期限が切れる", "アップロードを始めるのが遅れ、キーの有効期限が切れます。期限切れのキーがどう扱われるかを比べます。"],
    overreach: ["キーの範囲を超えて操作する", "アップロードのあと、クライアントが別のファイルへの書き込みと読み取りを試みます。"],
  } satisfies Record<Scenario, [string, string]>,
  sizeLabel: "ファイルのサイズ（仮想）",
  size: (mb: number) => `${mb} MB`,
  intro: "どちらも同じクライアントが同じファイルをストレージへ保存します。違いは、ファイルのデータがアプリを通るか、クライアントが限定されたキーでストレージへ直接送るかです。",
  without: "アプリがデータを中継",
  withPattern: "バレットキーで直接アップロード",
  withoutHint: "クライアントはアプリへファイルを送り、アプリがストレージへ転送します。データはすべてアプリを通ります。",
  withHint: "アプリは利用者を確認して限定されたキーを発行するだけです。クライアントはそのキーでストレージへ直接送ります。",
  client: "クライアント",
  clientRole: "ファイルをアップロードする",
  app: "アプリ",
  appRole: { without: "ファイルを受け取り、ストレージへ中継する", with: "利用者を確認し、キーを発行する" },
  storage: "ストレージ",
  storageRole: { without: "ファイルを保存する", with: "ファイルを保存し、キーの範囲と有効期限を検証する" },
  keyLabel: "クライアントが持つキー",
  keys: {
    none: "なし",
    valid: "有効（このファイルへの書き込みのみ、有効期限は短い）",
    expired: "有効期限切れ",
  } satisfies Record<Key, string>,
  directPath: "クライアントからストレージへの直接の通信",
  directIdle: "未使用",
  directOk: "キーの範囲内で成功",
  directDenied: "キーの範囲外または期限切れで拒否",
  events: {
    ask: {
      without: "クライアントがアップロードをアプリに要求しました。",
      with: "クライアントがアップロードをアプリに要求しました。",
    },
    grant: {
      without: "アプリが利用者を確認しました。ファイルはアプリを通して送ります。",
      with: "アプリが利用者を確認し、対象のファイルだけに書き込める、有効期限の短いキーを発行しました。",
    },
    wait: {
      without: "時間が経ちました。クライアントはキーを持たないので、何も起きません。",
      with: "時間が経ち、キーの有効期限が切れました。",
    },
    retry: {
      without: "再試行は不要です。アップロードは完了しています。",
      with: "クライアントがアプリに新しいキーを要求し、そのキーでもう一度アップロードして成功しました。",
    },
    other: {
      without: "アップロード用の窓口しかなく、ストレージへ直接つなげないので、別のファイルへの書き込みはできません。",
      with: "キーが許すのはこの1ファイルだけなので、別のファイルへの書き込みはストレージが拒否しました。",
    },
    read: {
      without: "アップロード用の窓口しかないので、ファイルの読み取りはできません。",
      with: "書き込み専用のキーでは読み取れないので、ストレージが拒否しました。",
    },
  },
  sendWithout: (mb: number) => `ファイル（${mb} MB）がアプリを通り、アプリがストレージへ転送しました。アプリは ${mb} MB のデータを扱いました。`,
  sendWithOk: (mb: number) => `クライアントがキーを使い、ファイル（${mb} MB）をストレージへ直接アップロードしました。アプリはデータを扱っていません。`,
  sendWithDenied: "キーの有効期限が切れていたので、ストレージがアップロードを拒否しました（403）。",
  stepLog: "このレーンの操作履歴",
  metrics: { appData: "アプリを通ったデータ量", uploaded: "完了したアップロード", denied: "拒否された操作" },
  ready: "未開始",
  observationTitle: "要点",
  observationReady: "「再生」か「1ステップ」で、同じ操作を2つの方式で追います。",
  keyPoint: "アプリはアクセスを認可するだけにして、データの転送はクライアントとストレージの間に任せるのがこのパターンの要点です。",
  observation: (scenario: Scenario, size: number, appWithout: number, appWith: number, deniedWith: number) => {
    switch (scenario) {
      case "normal": return `同じ ${size} MB のアップロードで、アプリを通ったデータ量は、中継が ${appWithout} MB、バレットキーが ${appWith} MB でした。アプリは認可だけを担当します。`;
      case "expired": return "期限切れのキーはストレージが拒否し、クライアントが新しいキーを取得して再試行しました。キーを短命にするほど漏えいの影響は小さくなりますが、再取得の仕組みが必要です。";
      case "overreach": return `キーの範囲（この1ファイルへの書き込み）を超える操作は、${deniedWith} 件とも拒否されました。キーの権限は必要最小限にします。`;
    }
  },
};

const en: typeof ja = {
  scenarioLabel: "What happens",
  scenarios: {
    normal: ["Upload a file", "The client uploads one file. Compare where the data travels."],
    expired: ["The key expires", "The client starts the upload late and the key has expired. Compare how an expired key is handled."],
    overreach: ["Go beyond the key's scope", "After the upload, the client tries to write to another file and to read a file."],
  },
  sizeLabel: "File size (virtual)",
  size: mb => `${mb} MB`,
  intro: "In both lanes the same client stores the same file in storage. The difference is whether the file data passes through the app or the client sends it straight to storage with a limited key.",
  without: "The app relays the data",
  withPattern: "Direct upload with a valet key",
  withoutHint: "The client sends the file to the app, and the app forwards it to storage. All of the data passes through the app.",
  withHint: "The app only verifies the user and issues a limited key. The client uses that key to send the file straight to storage.",
  client: "Client",
  clientRole: "Uploads the file",
  app: "App",
  appRole: { without: "Receives the file and relays it to storage", with: "Verifies the user and issues the key" },
  storage: "Storage",
  storageRole: { without: "Stores the file", with: "Stores the file and checks the key's scope and expiry" },
  keyLabel: "Key held by the client",
  keys: {
    none: "none",
    valid: "valid (write to this one file only, short-lived)",
    expired: "expired",
  },
  directPath: "Direct traffic from client to storage",
  directIdle: "not used",
  directOk: "succeeded within the key's scope",
  directDenied: "denied: outside the scope or expired",
  events: {
    ask: {
      without: "The client asks the app to upload.",
      with: "The client asks the app to upload.",
    },
    grant: {
      without: "The app verifies the user. The file will be sent through the app.",
      with: "The app verifies the user and issues a short-lived key that can write only to the target file.",
    },
    wait: {
      without: "Time passes. The client holds no key, so nothing happens.",
      with: "Time passes and the key expires.",
    },
    retry: {
      without: "No retry is needed. The upload has already completed.",
      with: "The client asks the app for a new key and uploads again, successfully.",
    },
    other: {
      without: "There is only the upload endpoint and no direct connection to storage, so writing to another file is impossible.",
      with: "The key allows only this one file, so storage rejected the write to another file.",
    },
    read: {
      without: "There is only the upload endpoint, so the file cannot be read.",
      with: "A write-only key cannot read, so storage rejected it.",
    },
  },
  sendWithout: mb => `The file (${mb} MB) passed through the app, which forwarded it to storage. The app handled ${mb} MB of data.`,
  sendWithOk: mb => `The client used the key to upload the file (${mb} MB) straight to storage. The app did not handle the data.`,
  sendWithDenied: "The key had expired, so storage rejected the upload (403).",
  stepLog: "Operations in this lane",
  metrics: { appData: "Data that passed through the app", uploaded: "Uploads completed", denied: "Operations denied" },
  ready: "Not started",
  observationTitle: "Key point",
  observationReady: "Press Play or Next step to follow the same actions through both approaches.",
  keyPoint: "The app only authorizes access and leaves the data transfer to the client and storage: that is the point of the pattern.",
  observation: (scenario, size, appWithout, appWith, deniedWith) => {
    switch (scenario) {
      case "normal": return `For the same ${size} MB upload, the data that passed through the app was ${appWithout} MB when relaying and ${appWith} MB with a valet key. The app only authorizes.`;
      case "expired": return "Storage rejected the expired key, and the client got a new key and retried. The shorter the key's life, the smaller the impact of a leak, but you need a way to get a new key.";
      case "overreach": return `All ${deniedWith} operations beyond the key's scope (writing to this one file) were denied. Grant the key only the permissions it needs.`;
    }
  },
};

export const copy = { ja, en } satisfies Record<Language, typeof ja>;
export type ValetCopy = typeof ja;

export function caption(text: ValetCopy, event: ValetEvent, name: "without" | "with", lane: Lane, size: number) {
  if (event === "send") {
    if (name === "without") return text.sendWithout(size);
    return lane.outcome === "denied" ? text.sendWithDenied : text.sendWithOk(size);
  }
  return text.events[event][name];
}
