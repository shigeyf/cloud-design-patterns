import type { Language } from "../../app/language";
import type { OffloadScenario } from "./model";

type ScenarioCopy = {
  name: string;
  description: string;
  source: string;
  metrics: readonly [string, string, string];
  start: string;
  progress: string;
  legend: readonly (readonly [tone: "good" | "bad" | "wait", label: string])[];
  done: (details: { services: number; leaked: number; invalidReached: number; edgeRejected: number }) => string;
};

export type OffloadCopy = {
  scenario: string;
  services: string;
  serviceCount: (count: number) => string;
  serviceNames: readonly string[];
  concerns: { tls: string; auth: string; limit: string };
  gateway: string;
  gatewayHint: string;
  without: string;
  offloaded: string;
  withoutHint: string;
  offloadedHint: string;
  businessOnly: string;
  missing: string;
  noGateway: string;
  legend: string;
  routeHint: string;
  serviceList: string;
  notStarted: string;
  observation: string;
  scenarios: Record<OffloadScenario, ScenarioCopy>;
  status: {
    leaked: (service: string) => string;
    rejectedBySelf: (service: string) => string;
    rejectedAtEdge: (service: string) => string;
    certificateStep: (service: string, updated: number, places: number) => string;
    gatewayCertificate: string;
    flood: (step: number, sent: number, invalid: number, valid: number, offloaded: boolean) => string;
  };
  card: {
    accepted: string;
    rejected: string;
    none: string;
    oldCertificate: string;
    newCertificate: string;
    gatewayCertificate: string;
    handled: (received: number, invalid: number) => string;
  };
  gatewayStatus: { oldCertificate: string; newCertificate: string; rejected: (count: number) => string };
};

export const offloadCopy = {
  ja: {
    scenario: "シナリオ",
    services: "サービスの数",
    serviceCount: count => `${count} 個`,
    serviceNames: ["注文", "カタログ", "決済", "配送", "レビュー"],
    concerns: { tls: "TLS", auth: "認証", limit: "レート制限" },
    gateway: "ゲートウェイ",
    gatewayHint: "TLS 終端・認証・レート制限を一度だけ実施",
    without: "ゲートウェイなし：各サービスが共通処理を実装",
    offloaded: "ゲートウェイオフロード：共通処理を入口で一度だけ実施",
    withoutHint: "サービスごとに TLS・認証・レート制限を実装・運用",
    offloadedHint: "サービスは業務処理に専念",
    businessOnly: "業務処理のみ",
    missing: "✕ 認証 未実装",
    noGateway: "ゲートウェイなし：要求はそのままサービスへ",
    legend: "球の色",
    routeHint: "実線：要求・更新　／　点線：応答（✓ 成功、× 拒否）",
    serviceList: "サービス",
    notStarted: "まだ開始していません。",
    observation: "観察",
    scenarios: {
      "auth-gap": {
        name: "認証の実装漏れ",
        description: "トークンを持たない要求を、サービスに1つずつ送ります。決済サービスだけ認証の実装が漏れています。",
        source: "クライアント（トークンなし）",
        legend: [["bad", "トークンなしの要求"]],
        metrics: ["認証を実装・運用する場所", "サービスに届いた要求", "トークンなしで受理された要求"],
        start: "「1ステップ」を押すと、トークンなしの要求を1件ずつ各サービスに送ります。",
        progress: "共通処理を各サービスで実装すると、1か所の実装漏れがそのまま穴になります。入口で確認すれば、サービスに届く前に止まります。",
        done: ({ services, leaked }) => `認証を実装する場所は ${services} か所から 1 か所になりました。ゲートウェイなしでは、実装漏れの1サービスが ${leaked} 件を受理しましたが、ゲートウェイありでは 0 件です。`,
      },
      certificate: {
        name: "TLS 証明書の更新",
        description: "クライアント向けの TLS 証明書を更新します。1ステップで1か所ずつ作業を進めます。",
        source: "運用担当（証明書の更新）",
        legend: [["wait", "証明書の更新作業"]],
        metrics: ["更新が必要な場所", "更新済み", "旧証明書のまま"],
        start: "「1ステップ」を押すと、証明書の更新作業を1か所ずつ進めます。",
        progress: "ゲートウェイなしでは、サービスの数だけ更新と確認が必要で、終わるまで旧証明書のサービスが残ります。",
        done: ({ services }) => `ゲートウェイなしでは ${services} か所すべてを更新するまで終わりませんでした。ゲートウェイありでは 1 か所の更新で完了しました。`,
      },
      flood: {
        name: "不正・過剰な要求",
        description: "正常な要求に、トークンのない要求とレート制限を超えた要求が混ざったバーストを3回送ります。",
        source: "クライアント（正常・不正が混在）",
        legend: [["good", "正常な要求"], ["bad", "トークンなし"], ["wait", "レート制限超過"]],
        metrics: ["サービスに届いた要求", "うち、サービスが処理した不正な要求", "処理された正常な要求"],
        start: "「1ステップ」を押すと、8 件のバーストを送ります。正常 4 件、トークンなし 2 件、レート制限超過 2 件です。",
        progress: "正常な要求の処理数は変わりません。違いは、不正な要求をサービスが処理するか、入口で止めるかです。",
        done: ({ invalidReached, edgeRejected }) => `不正な要求 ${invalidReached} 件は、ゲートウェイなしではサービスの処理枠を使いました。ゲートウェイありでは ${edgeRejected} 件を入口で拒否し、サービスには 0 件でした。`,
      },
    },
    status: {
      leaked: service => `${service}：認証の実装漏れ。トークンなしの要求を受理しました。`,
      rejectedBySelf: service => `${service}：自分の認証チェックで 401 を返しました。`,
      rejectedAtEdge: service => `ゲートウェイが 401 で拒否しました。${service} には届いていません。`,
      certificateStep: (service, updated, places) => `${service}の証明書を更新しました（${updated} / ${places} か所）。`,
      gatewayCertificate: "ゲートウェイの証明書を更新しました（1 / 1 か所）。サービス側の作業はありません。",
      flood: (step, sent, invalid, valid, offloaded) => offloaded
        ? `バースト ${step}：不正な ${invalid} 件を入口で拒否し、正常な ${valid} 件だけがサービスに届きました。`
        : `バースト ${step}：${sent} 件すべてがサービスに届き、不正な ${invalid} 件もサービスが処理して拒否しました。`,
    },
    card: {
      accepted: "✕ トークンなしで受理",
      rejected: "✓ 自分で 401 拒否",
      none: "要求なし",
      oldCertificate: "… 証明書 v1（更新前）",
      newCertificate: "✓ 証明書 v2（更新済み）",
      gatewayCertificate: "クライアント向け証明書はゲートウェイが担当",
      handled: (received, invalid) => `処理 ${received} 件（不正 ${invalid} 件）`,
    },
    gatewayStatus: {
      oldCertificate: "… 証明書 v1（更新前）",
      newCertificate: "✓ 証明書 v2（更新済み）",
      rejected: count => `✓ 拒否 ${count} 件`,
    },
  },
  en: {
    scenario: "Scenario",
    services: "Number of services",
    serviceCount: count => `${count} services`,
    serviceNames: ["Orders", "Catalog", "Payments", "Shipping", "Reviews"],
    concerns: { tls: "TLS", auth: "Authentication", limit: "Rate limit" },
    gateway: "Gateway",
    gatewayHint: "TLS termination, authentication, rate limiting — once",
    without: "Without a gateway: every service implements the shared concerns",
    offloaded: "Gateway offloading: shared concerns handled once at the edge",
    withoutHint: "Each service implements and operates TLS, authentication, and rate limiting",
    offloadedHint: "Services focus on business logic",
    businessOnly: "Business logic only",
    missing: "✕ Authentication missing",
    noGateway: "No gateway: requests go straight to the services",
    legend: "Dot colors",
    routeHint: "Solid: request or renewal · dashed: response (✓ success, × rejected)",
    serviceList: "Services",
    notStarted: "Not started yet.",
    observation: "Observation",
    scenarios: {
      "auth-gap": {
        name: "Missing authentication check",
        description: "Send requests without a token, one per service. Only the Payments service forgot to implement authentication.",
        source: "Client (no token)",
        legend: [["bad", "Request without a token"]],
        metrics: ["Places that implement authentication", "Requests that reached services", "Unauthenticated requests accepted"],
        start: "Press “Next step” to send one unauthenticated request to each service in turn.",
        progress: "When every service implements the shared concern itself, one missed check becomes a hole. Checking at the edge stops the request before it reaches a service.",
        done: ({ services, leaked }) => `Authentication now lives in 1 place instead of ${services}. Without a gateway, the one service that missed the check accepted ${leaked} request; with the gateway, 0.`,
      },
      certificate: {
        name: "TLS certificate renewal",
        description: "Renew the client-facing TLS certificate. Each step advances the work by one place.",
        source: "Operator (certificate renewal)",
        legend: [["wait", "Certificate renewal work"]],
        metrics: ["Places to update", "Updated", "Still on the old certificate"],
        start: "Press “Next step” to advance the certificate renewal one place at a time.",
        progress: "Without a gateway, every service needs an update and a check, and some stay on the old certificate until the last one is done.",
        done: ({ services }) => `Without a gateway, the renewal was not finished until all ${services} places were updated. With the gateway, one update completed it.`,
      },
      flood: {
        name: "Invalid and excessive requests",
        description: "Send three bursts that mix valid requests with requests without a token and requests above the rate limit.",
        source: "Client (valid and invalid mixed)",
        legend: [["good", "Valid request"], ["bad", "No token"], ["wait", "Above the rate limit"]],
        metrics: ["Requests that reached services", "Invalid requests processed by services", "Valid requests processed"],
        start: "Press “Next step” to send a burst of 8 requests: 4 valid, 2 without a token, and 2 above the rate limit.",
        progress: "The number of valid requests processed does not change. The difference is whether services process the invalid requests or the edge stops them.",
        done: ({ invalidReached, edgeRejected }) => `Without a gateway, ${invalidReached} invalid requests used service capacity. With the gateway, ${edgeRejected} were rejected at the edge and 0 reached a service.`,
      },
    },
    status: {
      leaked: service => `${service}: authentication was never implemented, so it accepted the unauthenticated request.`,
      rejectedBySelf: service => `${service}: its own authentication check returned 401.`,
      rejectedAtEdge: service => `The gateway rejected it with 401. It never reached ${service}.`,
      certificateStep: (service, updated, places) => `Renewed the certificate for ${service} (${updated} of ${places} places).`,
      gatewayCertificate: "Renewed the gateway certificate (1 of 1 place). No work on the services.",
      flood: (step, sent, invalid, valid, offloaded) => offloaded
        ? `Burst ${step}: the gateway rejected ${invalid} invalid requests, and only the ${valid} valid ones reached services.`
        : `Burst ${step}: all ${sent} requests reached services, and services also processed and rejected the ${invalid} invalid ones.`,
    },
    card: {
      accepted: "✕ Accepted without a token",
      rejected: "✓ Rejected itself (401)",
      none: "No requests",
      oldCertificate: "… Certificate v1 (not renewed)",
      newCertificate: "✓ Certificate v2 (renewed)",
      gatewayCertificate: "The gateway owns the client-facing certificate",
      handled: (received, invalid) => `Processed ${received} (${invalid} invalid)`,
    },
    gatewayStatus: {
      oldCertificate: "… Certificate v1 (not renewed)",
      newCertificate: "✓ Certificate v2 (renewed)",
      rejected: count => `✓ Rejected ${count}`,
    },
  },
} satisfies Record<Language, OffloadCopy>;
