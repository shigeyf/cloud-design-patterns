import type { Language } from "../../app/language";
import type { BffScenario, ClientId } from "./model";

type ScenarioCopy = {
  name: string;
  description: string;
  legend: readonly (readonly [tone: "good" | "bad" | "wait", label: string])[];
  metrics: readonly [string, string, string];
  start: string;
  progress: string;
  done: (details: {
    sharedMobile: number;
    sharedMobileUnused: number;
    bffMobile: number;
    sharedSeconds: number;
    bffSeconds: number;
    sharedFailed: number;
  }) => string;
};

export type BffCopy = {
  scenario: string;
  shared: string;
  bff: string;
  sharedHint: string;
  bffHint: string;
  clients: Record<ClientId, string>;
  clientList: string;
  sceneMobile: string;
  sceneServices: string;
  sceneFlow: string;
  sharedBackend: string;
  sharedBackendHint: string;
  bffNames: Record<ClientId, string>;
  bffHints: Record<ClientId, string>;
  downstream: string;
  downstreamHint: string;
  units: (count: number) => string;
  seconds: (count: number) => string;
  received: string;
  used: string;
  unused: string;
  noRequest: string;
  failedResponse: string;
  meterLabel: (sent: number, used: number) => string;
  contract: (version: number) => string;
  legend: string;
  notStarted: string;
  observation: string;
  scenarios: Record<BffScenario, ScenarioCopy>;
  status: {
    delivered: (client: ClientId, sent: number, used: number) => string;
    failed: string;
    change: (shared: boolean) => string;
    release: (shared: boolean) => string;
  };
};

export const bffCopy = {
  ja: {
    scenario: "シナリオ",
    shared: "汎用バックエンド 1 つを全クライアントが共有",
    bff: "クライアント別の BFF：それぞれの画面に合わせて整形",
    sharedHint: "Web の画面に合わせた同じレスポンスを、すべてのクライアントへ返す",
    bffHint: "Web 向けとモバイル向けで、レスポンスと変更を分ける",
    clients: { web: "Web ブラウザー", mobile: "モバイルアプリ" },
    clientList: "クライアント",
    sceneMobile: "モバイル",
    sceneServices: "業務サービス",
    sceneFlow: "黄：要求 →　緑：応答 ←　赤：形式の不一致",
    sharedBackend: "汎用バックエンド",
    sharedBackendHint: "全クライアント共通の API",
    bffNames: { web: "Web 向け BFF", mobile: "モバイル向け BFF" },
    bffHints: { web: "画面に必要な情報を集約", mobile: "必要な項目だけに絞る" },
    downstream: "共有する業務サービス",
    downstreamHint: "カタログ・レビュー・在庫など。業務ロジックは1か所",
    units: count => `${count} 単位`,
    seconds: count => `${count} 仮想秒`,
    received: "受信",
    used: "使用",
    unused: "未使用",
    noRequest: "要求なし",
    failedResponse: "✕ 失敗：想定外の形式",
    meterLabel: (sent, used) => `受信 ${sent} 単位のうち、使用 ${used} 単位`,
    contract: version => `レビュー形式 v${version}`,
    legend: "状態の色",
    notStarted: "まだ開始していません。",
    observation: "観察",
    scenarios: {
      needs: {
        name: "クライアントごとに必要なデータが違う",
        description: "Web は商品ページの全情報（12 単位）を必要とし、モバイルは概要（2 単位）だけで足ります。同じ条件でそれぞれ1回ずつ要求します。",
        legend: [["good", "正常な応答"]],
        metrics: ["Web が受信した量（単位）", "モバイルが受信した量（単位）", "モバイルで使われなかった量（単位）"],
        start: "「1ステップ」を押すと、Web、モバイルの順に1回ずつ要求します。",
        progress: "汎用バックエンドは、Web に必要な量をモバイルにも返します。BFF は、クライアントごとに必要な量を返します。",
        done: ({ sharedMobile, sharedMobileUnused, bffMobile }) =>
          `汎用バックエンドでは、モバイルが ${sharedMobile} 単位を受信し、${sharedMobileUnused} 単位を使いませんでした。モバイル向け BFF では、必要な ${bffMobile} 単位だけでした。`,
      },
      "slow-network": {
        name: "低速なモバイル回線",
        description: "モバイルが低速な回線で3画面を続けて開きます。必要な量は 2・4・2 単位で、回線は 1 仮想秒あたり 2 単位とします。",
        legend: [["good", "正常な応答"]],
        metrics: ["モバイルが受信した量（単位）", "モバイルの待ち時間（仮想秒）", "モバイルで使われなかった量（単位）"],
        start: "「1ステップ」を押すと、モバイルが画面を1つずつ開きます。",
        progress: "使わないデータも回線を通るため、画面を開くたびに待ち時間が積み重なります。",
        done: ({ sharedSeconds, bffSeconds }) =>
          `3画面の待ち時間は、汎用バックエンドで ${sharedSeconds} 仮想秒、モバイル向け BFF で ${bffSeconds} 仮想秒でした。`,
      },
      "web-change": {
        name: "Web 向けの変更",
        description: "Web チームがレビューの返却形式を変更します（v1 → v2）。更新していないモバイルアプリは v1 のまま動いています。",
        legend: [["wait", "変更作業"], ["good", "正常な応答"], ["bad", "形式の不一致"]],
        metrics: ["調整が必要なチーム", "形式が変わったクライアント", "失敗したモバイル要求"],
        start: "「1ステップ」を押すと、変更の依頼、リリース、Web の要求、モバイルの要求の順に進みます。",
        progress: "共通のバックエンドを変えると、変更は全クライアントに及びます。BFF なら、変更を Web 向けだけに閉じ込められます。",
        done: ({ sharedFailed }) =>
          `Web 向けの変更が、汎用バックエンドでは更新していないモバイルにも及び、要求が ${sharedFailed} 件失敗しました。BFF では Web 向け BFF だけを変更したので、モバイルは影響を受けませんでした。`,
      },
    },
    status: {
      delivered: (client, sent, used) =>
        `${client === "web" ? "Web" : "モバイル"}：${sent} 単位を受信し、${used} 単位を使いました。`,
      failed: "モバイル：レビューの形式が v2 に変わっており、処理に失敗しました。",
      change: shared => shared
        ? "Web チームがレビュー形式の変更を依頼。共通 API は両クライアントが使うため、モバイルチームとも調整が必要です。"
        : "Web チームがレビュー形式の変更を依頼。Web 向け BFF だけの変更なので、調整は不要です。",
      release: shared => shared
        ? "リリース：共通 API のレビュー形式が v2 になり、全クライアントに適用されました。"
        : "リリース：Web 向け BFF だけレビュー形式が v2 になりました。モバイル向け BFF は v1 のままです。",
    },
  },
  en: {
    scenario: "Scenario",
    shared: "One general-purpose backend shared by all clients",
    bff: "A BFF per client: shaped to each client’s screens",
    sharedHint: "Returns the same web-sized response to every client",
    bffHint: "Separates responses and changes for web and mobile",
    clients: { web: "Web browser", mobile: "Mobile app" },
    clientList: "Clients",
    sceneMobile: "Mobile",
    sceneServices: "Services",
    sceneFlow: "Yellow: request →  Green: response ←  Red: format mismatch",
    sharedBackend: "General-purpose backend",
    sharedBackendHint: "One API for every client",
    bffNames: { web: "Web BFF", mobile: "Mobile BFF" },
    bffHints: { web: "Aggregates what the page needs", mobile: "Trims to the needed fields" },
    downstream: "Shared business services",
    downstreamHint: "Catalog, reviews, inventory, and so on. Business logic stays in one place",
    units: count => `${count} ${count === 1 ? "unit" : "units"}`,
    seconds: count => `${count} virtual s`,
    received: "Received",
    used: "Used",
    unused: "Unused",
    noRequest: "No request",
    failedResponse: "✕ Failed: unexpected format",
    meterLabel: (sent, used) => `${used} of ${sent} received units used`,
    contract: version => `Reviews format v${version}`,
    legend: "State colors",
    notStarted: "Not started.",
    observation: "Observation",
    scenarios: {
      needs: {
        name: "Clients need different data",
        description: "Web needs the full product page (12 units); mobile needs only a summary (2 units). Each client makes one request under the same conditions.",
        legend: [["good", "Successful response"]],
        metrics: ["Received by web (units)", "Received by mobile (units)", "Unused by mobile (units)"],
        start: "Select “Next step” to send one request from web, then one from mobile.",
        progress: "The general-purpose backend returns what web needs to mobile as well. Each BFF returns what its own client needs.",
        done: ({ sharedMobile, sharedMobileUnused, bffMobile }) =>
          `With the general-purpose backend, mobile received ${sharedMobile} units and did not use ${sharedMobileUnused}. With the mobile BFF, it received only the ${bffMobile} units it needed.`,
      },
      "slow-network": {
        name: "Mobile on a slow network",
        description: "Mobile opens three screens in a row over a slow link. It needs 2, 4, and 2 units, and the link carries 2 units per virtual second.",
        legend: [["good", "Successful response"]],
        metrics: ["Received by mobile (units)", "Mobile waiting time (virtual s)", "Unused by mobile (units)"],
        start: "Select “Next step” to open one mobile screen at a time.",
        progress: "Unused data still crosses the link, so the waiting time adds up with every screen.",
        done: ({ sharedSeconds, bffSeconds }) =>
          `Waiting time across the three screens was ${sharedSeconds} virtual s with the general-purpose backend and ${bffSeconds} virtual s with the mobile BFF.`,
      },
      "web-change": {
        name: "A web-only change",
        description: "The web team changes the reviews format (v1 to v2). The mobile app has not been updated and still expects v1.",
        legend: [["wait", "Change work"], ["good", "Successful response"], ["bad", "Format mismatch"]],
        metrics: ["Teams to coordinate", "Clients whose format changed", "Failed mobile requests"],
        start: "Select “Next step” to go through the change request, release, a web request, and a mobile request.",
        progress: "Changing a shared backend reaches every client. With BFFs, the change stays within the web side.",
        done: ({ sharedFailed }) =>
          `With the general-purpose backend, the web-only change also reached the non-updated mobile app, and ${sharedFailed} request failed. With BFFs, only the web BFF changed, so mobile was unaffected.`,
      },
    },
    status: {
      delivered: (client, sent, used) =>
        `${client === "web" ? "Web" : "Mobile"}: received ${sent} units and used ${used}.`,
      failed: "Mobile: the reviews format changed to v2 and processing failed.",
      change: shared => shared
        ? "The web team requests a reviews format change. The shared API serves both clients, so the mobile team must be involved."
        : "The web team requests a reviews format change. Only the web BFF changes, so no coordination is needed.",
      release: shared => shared
        ? "Release: the shared API now returns reviews format v2 to every client."
        : "Release: only the web BFF returns reviews format v2. The mobile BFF stays on v1.",
    },
  },
} satisfies Record<Language, BffCopy>;
