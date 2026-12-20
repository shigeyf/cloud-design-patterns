import type { Language } from "../../app/language";
import { deployStep, hitRatio } from "./model";
import type { HostingConfig, HostingState, Path, Scenario } from "./model";

export type Observation = "start" | "cold" | "hit" | "refill" | "stale" | "versioned" | "refreshed" | "done";

export type HostingCopy = {
  scenarioLabel: string;
  scenarios: Record<Scenario, readonly [name: string, description: string]>;
  fields: Record<"share" | "ttl" | "traffic", string>;
  purpose: string;
  mix: (staticRequests: number, dynamicRequests: number) => string;
  origin: (version: number, deployAt: number | null) => string;
  lanes: Record<Path, readonly [title: string, description: string]>;
  users: string;
  kinds: readonly [staticLabel: string, dynamicLabel: string];
  app: string;
  originNode: string;
  loadCaption: (percent: number, capacity: number) => string;
  appBreakdown: (staticRequests: number, dynamicRequests: number) => string;
  appDynamic: (dynamicRequests: number, percent: number) => string;
  backlog: (requests: number) => string;
  edgeResult: (hits: number, misses: number) => string;
  cacheCaption: (cache: { version: number; age: number } | null, ttl: number) => string;
  originCaption: (version: number) => string;
  directLines: (lane: { staticRequests: number; dynamicRequests: number; load: number; backlog: number }) => readonly string[];
  offloadedLines: (lane: {
    staticRequests: number; dynamicRequests: number; hits: number; misses: number; stale: number; load: number; ratio: number;
  }) => readonly string[];
  metrics: readonly [load: string, staticLatency: string, dynamicLatency: string, stale: string];
  history: string;
  historyNone: string;
  historyCell: (step: number, latency: number) => string;
  observation: string;
  observations: Record<Observation, (state: HostingState, config: HostingConfig) => string>;
  announce: (step: number) => string;
};

const summary = {
  ja: (state: HostingState) =>
    `完了しました。アプリだけ: 負荷 ${state.direct.load}%・待機中の要求 ${state.direct.backlog}・静的コンテンツの待ち時間 ${state.direct.staticLatency}。オフロード: アプリの負荷 ${state.offloaded.load}%・待機中の要求 ${state.offloaded.backlog}・静的コンテンツの待ち時間 ${state.offloaded.staticLatency}・キャッシュヒット率 ${hitRatio(state.offloaded)}%・古い応答 ${state.offloaded.totalStale} 件。`,
  en: (state: HostingState) =>
    `Done. App only: load ${state.direct.load}%, ${state.direct.backlog} queued requests, static latency ${state.direct.staticLatency}. Offloaded: app load ${state.offloaded.load}%, ${state.offloaded.backlog} queued requests, static latency ${state.offloaded.staticLatency}, cache hit ratio ${hitRatio(state.offloaded)}%, ${state.offloaded.totalStale} stale responses.`,
};

export const hostingCopy = {
  ja: {
    scenarioLabel: "コンテンツ更新のシナリオ",
    scenarios: {
      steady: ["コンテンツは変わらない", "更新はありません。キャッシュの有効期間（TTL）が切れるたびに、エッジが原本を取り直します。"],
      unversioned: ["同じ URL のまま更新する", `ステップ ${deployStep} で同じ URL のまま新しいバージョンを公開します。キャッシュは変更を知らないので、TTL が切れるまで古い版を返し続けます。`],
      purge: ["更新後にキャッシュを削除（パージ）する", `ステップ ${deployStep} で同じ URL のまま公開し、キャッシュの削除を依頼します。削除が反映されるまでの間（デモでは 1 ステップ）は、古い版が返ります。`],
      versioned: ["バージョン付きの URL で公開する", `ステップ ${deployStep} で新しい URL に新しい版を公開し、ページがその URL を参照します。新しい URL は 1 回だけ原本から取得され、古い版が返ることはありません。`],
    },
    fields: { share: "静的リクエストの割合（%）", ttl: "キャッシュの有効期間 TTL（ステップ）", traffic: "1 ステップあたりのリクエスト数" },
    purpose: "同じトラフィックを、アプリサーバーがすべて処理する構成と、静的コンテンツを Blob Storage に置いて Front Door のキャッシュ経由で配信する構成に与えます。1 ステップは 1 回の計測周期で、アプリの処理能力は 1 ステップあたり 16 リクエストです。待ち時間と負荷は相対的な仮想値です。デモのキャッシュは 1 つですが、実際のエッジ拠点はそれぞれ独自のキャッシュを持ちます。",
    mix: (staticRequests, dynamicRequests) => `1 ステップ: 静的 ${staticRequests} 件・動的 ${dynamicRequests} 件`,
    origin: (version, deployAt) => deployAt === null ? `原本: 版 ${version}（更新なし）` : `原本: 版 ${version}（ステップ ${deployAt} で更新）`,
    lanes: {
      direct: ["アプリサーバーがすべて配信（オフロードなし）", "画像・スクリプト・CSS も動的なページも、同じアプリサーバーが処理します。静的なリクエストがアプリの CPU と帯域を使い、処理能力を超えると待ち行列が伸びます。"],
      offloaded: ["静的コンテンツを Blob + Front Door から配信", "静的なリクエストは、エッジのキャッシュ、ミスのときは Blob Storage が処理します。アプリには動的なリクエストだけが届きます。"],
    },
    users: "利用者",
    kinds: ["静的", "動的"],
    app: "App Service",
    originNode: "Blob",
    loadCaption: (percent, capacity) => `負荷 ${percent}%（容量 ${capacity}）`,
    appBreakdown: (staticRequests, dynamicRequests) => `静的 ${staticRequests} + 動的 ${dynamicRequests}`,
    appDynamic: (dynamicRequests, percent) => `動的 ${dynamicRequests} · 負荷 ${percent}%`,
    backlog: requests => `待機中 ${requests}`,
    edgeResult: (hits, misses) => `ヒット ${hits} · ミス ${misses}`,
    cacheCaption: (cache, ttl) => cache === null ? "キャッシュ: 空" : `版 ${cache.version} · ${cache.age}/${ttl} ステップ`,
    originCaption: version => `原本 版 ${version}`,
    directLines: lane => [
      `静的 ${lane.staticRequests} 件と動的 ${lane.dynamicRequests} 件を、すべてアプリが処理します（負荷 ${lane.load}%）。`,
      lane.backlog > 0 ? `処理しきれない要求が ${lane.backlog} 件たまり、静的・動的ともに待ち時間が伸びます。` : "処理能力に収まっています。",
    ],
    offloadedLines: lane => [
      `静的 ${lane.staticRequests} 件: キャッシュのヒット ${lane.hits} 件、ミス ${lane.misses} 件（ミスは Blob Storage から取得）。累計のヒット率は ${lane.ratio}% です。`,
      lane.stale > 0 ? `ヒットのうち ${lane.stale} 件は古い版です。キャッシュは原本の更新を知りません。` : "返している静的コンテンツは最新です。",
      `動的 ${lane.dynamicRequests} 件: アプリが処理します（負荷 ${lane.load}%）。`,
    ],
    metrics: ["アプリの負荷", "静的の待ち時間", "動的の待ち時間", "古い応答（累計）"],
    history: "ステップごとの静的コンテンツの待ち時間",
    historyNone: "まだリクエストは流れていません。",
    historyCell: (step, latency) => `ステップ ${step}: 待ち時間 ${latency}`,
    observation: "観察",
    observations: {
      start: () => "再生するか 1 ステップ進めてください。左は同じアプリがすべて、右は静的コンテンツを別の配信経路に分けます。",
      cold: () => "最初のリクエストはキャッシュが空なのでミスになり、Blob Storage から取得してキャッシュを満たします。以降の静的リクエストはキャッシュに当たり、アプリには届きません。",
      hit: (state) =>
        state.direct.backlog > 0
          ? "静的リクエストはキャッシュに当たり、アプリの負荷は動的な分だけです。アプリだけの構成では、静的な分も処理するため待ち行列が伸び続けます。"
          : "静的リクエストはキャッシュに当たり、アプリの負荷は動的な分だけです。トラフィックが小さいと差は目立ちません。静的コンテンツが少量なら、分ける効果は小さくなります。",
      refill: () => "キャッシュの有効期間（TTL）が切れ、エッジが原本を取り直しています。TTL を短くすると新しさは増しますが、ミスと原本へのアクセスが増えます。",
      stale: (_, config) =>
        config.scenario === "purge"
          ? "原本は更新されましたが、キャッシュの削除はまだ反映されていないため、古い版が返ります。削除の反映には時間がかかり、ブラウザーのキャッシュは別に残ります。"
          : "原本は更新されましたが、URL が同じなのでキャッシュは変更に気づかず、TTL が切れるまで古い版を返します。原本を変更・削除しても、キャッシュ済みのコピーは無効になりません。",
      versioned: () => "新しい URL は初めて参照されるため、1 回だけミスになり、原本から新しい版を取得します。古い URL のキャッシュは使われないので、古い版が返ることはありません。",
      refreshed: () => "キャッシュが更新後の版に置き換わりました。以降は新しい版がヒットします。",
      done: summary.ja,
    },
    announce: step => `ステップ ${step} の計測が完了しました。`,
  },
  en: {
    scenarioLabel: "Content update scenario",
    scenarios: {
      steady: ["Content never changes", "There is no update. Each time the cache's time to live (TTL) expires, the edge fetches the origin again."],
      unversioned: ["Update under the same URL", `At step ${deployStep} a new version is published under the same URL. The cache does not know about the change, so it keeps returning the old version until the TTL expires.`],
      purge: ["Update, then purge the cache", `At step ${deployStep} a new version is published under the same URL and a purge is requested. Until the purge takes effect (1 step in the demo), the old version is still served.`],
      versioned: ["Publish under a versioned URL", `At step ${deployStep} the new version is published under a new URL and the page references it. The new URL is fetched from the origin once, and the old version is never served.`],
    },
    fields: { share: "Static share of requests (%)", ttl: "Cache TTL (steps)", traffic: "Requests per step" },
    purpose: "The same traffic reaches a setup where the app server handles everything and a setup where static content lives in Blob Storage and is delivered through the Front Door cache. One step is one measurement interval, and the app can process 16 requests per step. Latency and load are relative, virtual values. The demo has a single cache, whereas in practice each edge site has its own.",
    mix: (staticRequests, dynamicRequests) => `Per step: ${staticRequests} static, ${dynamicRequests} dynamic`,
    origin: (version, deployAt) => deployAt === null ? `Origin: version ${version} (no update)` : `Origin: version ${version} (updated at step ${deployAt})`,
    lanes: {
      direct: ["The app server delivers everything (no offloading)", "Images, scripts and CSS are handled by the same app server as the dynamic pages. Static requests use the app's CPU and bandwidth, and the queue grows once its capacity is exceeded."],
      offloaded: ["Static content from Blob + Front Door", "Static requests are answered by the edge cache, or by Blob Storage on a miss. Only dynamic requests reach the app."],
    },
    users: "Users",
    kinds: ["Static", "Dynamic"],
    app: "App Service",
    originNode: "Blob",
    loadCaption: (percent, capacity) => `Load ${percent}% (capacity ${capacity})`,
    appBreakdown: (staticRequests, dynamicRequests) => `Static ${staticRequests} + dynamic ${dynamicRequests}`,
    appDynamic: (dynamicRequests, percent) => `Dynamic ${dynamicRequests} · load ${percent}%`,
    backlog: requests => `Queued ${requests}`,
    edgeResult: (hits, misses) => `Hit ${hits} · miss ${misses}`,
    cacheCaption: (cache, ttl) => cache === null ? "Cache: empty" : `v${cache.version} · ${cache.age}/${ttl} steps`,
    originCaption: version => `Origin v${version}`,
    directLines: lane => [
      `The app handles all ${lane.staticRequests} static and ${lane.dynamicRequests} dynamic requests (load ${lane.load}%).`,
      lane.backlog > 0 ? `${lane.backlog} requests it cannot process pile up, so latency grows for static and dynamic requests alike.` : "It is within its capacity.",
    ],
    offloadedLines: lane => [
      `Static ${lane.staticRequests}: ${lane.hits} cache hits, ${lane.misses} misses (a miss is fetched from Blob Storage). The cumulative hit ratio is ${lane.ratio}%.`,
      lane.stale > 0 ? `${lane.stale} of the hits are the old version. The cache does not know the origin changed.` : "The static content being served is current.",
      `Dynamic ${lane.dynamicRequests}: handled by the app (load ${lane.load}%).`,
    ],
    metrics: ["App load", "Static latency", "Dynamic latency", "Stale responses (total)"],
    history: "Static content latency per step",
    historyNone: "No requests yet.",
    historyCell: (step, latency) => `Step ${step}: latency ${latency}`,
    observation: "Observation",
    observations: {
      start: () => "Press Play or step once. On the left the app handles everything; on the right static content takes a separate delivery path.",
      cold: () => "The first request misses because the cache is empty, so it is fetched from Blob Storage and fills the cache. After that, static requests hit the cache and never reach the app.",
      hit: state =>
        state.direct.backlog > 0
          ? "Static requests hit the cache, so the app carries only the dynamic load. With the app alone, static requests add to the work and the queue keeps growing."
          : "Static requests hit the cache, so the app carries only the dynamic load. With little traffic the difference is small, and with a small amount of static content offloading gains little.",
      refill: () => "The cache TTL has expired and the edge fetches the origin again. A shorter TTL keeps content fresher but causes more misses and more origin requests.",
      stale: (_, config) =>
        config.scenario === "purge"
          ? "The origin was updated, but the purge has not taken effect yet, so the old version is served. A purge takes time to propagate, and browser caches are separate."
          : "The origin was updated, but the URL is unchanged, so the cache does not notice and serves the old version until the TTL expires. Changing or deleting the origin does not invalidate cached copies.",
      versioned: () => "The new URL is referenced for the first time, so it misses once and fetches the new version from the origin. The old URL's cache entry is not used, so the old version is never served.",
      refreshed: () => "The cache now holds the updated version, and the new version hits from here on.",
      done: summary.en,
    },
    announce: step => `Step ${step} measurement complete.`,
  },
} satisfies Record<Language, HostingCopy>;

export function observe(state: HostingState, config: HostingConfig): Observation {
  const lane = state.offloaded;
  if (state.step === 0) return "start";
  if (state.step >= state.endStep) return "done";
  if (lane.stale > 0) return "stale";
  if (lane.misses === 0) return "hit";
  if (state.step === 1) return "cold";
  if (config.scenario === "versioned" && state.step === deployStep) return "versioned";
  return lane.totalStale > 0 ? "refreshed" : "refill";
}
