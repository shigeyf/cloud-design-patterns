import type { Language } from "../../app/language";
import type { BreakerSettings, BreakerState, Outcome, Phase } from "./model";

type BreakerCopy = {
  fields: Record<keyof BreakerSettings, string>;
  phases: Record<Phase, [name: string, action: string]>;
  outcomes: Record<Outcome, string>;
  retry: string;
  retryHelp: string;
  request: string;
  backend: string;
  down: string;
  healthy: string;
  direct: string;
  guarded: string;
  directStatus: string;
  idle: string;
  forwarded: string;
  failed: string;
  blocked: string;
  observation: string;
  timeline: string;
  schedule: (start: number, duration: number) => string;
  phaseStatus: (attempted: string | null, next: string) => string;
  summary: (direct: number, blocked: number) => string;
  reason: Record<"ready" | "openDown" | "openHealthy" | "probeSucceeded" | "probeFailed" | "tripped" | "trippedOnAttempt" | "failing" | "healthy", string>;
};

export const breakerCopy = {
  ja: {
    fields: { threshold: "連続失敗のしきい値（回）", cooldown: "遮断するステップ数", outage: "障害が続くステップ数" },
    phases: { closed: ["閉", "通常転送"], open: ["開", "転送せず遮断"], "half-open": ["半開", "1件だけ試験"] },
    outcomes: { success: "転送成功", failure: "転送したが API で失敗", blocked: "API に転送せず遮断" },
    retry: "Retry と組み合わせる",
    retryHelp: "API で失敗した場合だけ、そのステップ内で1回再試行します。ブレーカーによる遮断は再試行しません。切り替えるとステップ0に戻ります。",
    request: "要求",
    backend: "依存先 API",
    down: "障害中",
    healthy: "正常",
    direct: "遮断なし",
    guarded: "サーキットブレーカーあり",
    directStatus: "初回も再試行も、依存先 API に直接送ります。",
    idle: "未実行",
    forwarded: "API への転送累計",
    failed: "API での失敗累計",
    blocked: "遮断累計",
    observation: "ここに注目",
    timeline: "このステップの試行順序",
    schedule: (start, duration) => `毎ステップ各方式に新規要求が1件。ステップ ${start} から ${duration} ステップの間、転送された要求は失敗します。`,
    phaseStatus: (attempted, next) => attempted ? `最後の試行：${attempted} ／ 次のステップ：${next}` : `開始時：${next}`,
    summary: (direct, blocked) => `対照側の転送は累計 ${direct} 件。ブレーカーによる遮断は累計 ${blocked} 件。`,
    reason: {
      ready: "障害が起きる前から再生し、両方式の動きを比べます。",
      openDown: "障害中、遮断ありでは API に転送しません。遮断なしでは API での失敗が続きます。",
      openHealthy: "API は復旧しましたが、遮断期間が終わるまでは転送しません。",
      probeSucceeded: "試験呼び出しに成功しました。次のステップから通常転送に戻ります。",
      probeFailed: "試験呼び出しに失敗したので、再び遮断期間に入ります。",
      tripped: "連続失敗がしきい値に達しました。次のステップから遮断します。",
      trippedOnAttempt: "初回の失敗でしきい値に達したため、この要求の再試行も API に届きません。",
      failing: "API で失敗しました。連続失敗がしきい値に達するまでは転送します。",
      healthy: "API は正常です。両方式で呼び出しが成功しました。",
    },
  },
  en: {
    fields: { threshold: "Consecutive failures to trip", cooldown: "Steps to stay open", outage: "Outage duration (steps)" },
    phases: { closed: ["Closed", "Forwarding"], open: ["Open", "Rejecting calls"], "half-open": ["Half-open", "One trial call"] },
    outcomes: { success: "Forwarded and succeeded", failure: "Forwarded but failed at the API", blocked: "Blocked before reaching the API" },
    retry: "Combine with Retry",
    retryHelp: "An API failure triggers one immediate retry in the same step. A rejection by the breaker is not retried. Switching modes returns to step 0.",
    request: "Request",
    backend: "Dependency API",
    down: "Down",
    healthy: "Healthy",
    direct: "Without a breaker",
    guarded: "With a circuit breaker",
    directStatus: "Initial calls and any retries go directly to the API.",
    idle: "Not started",
    forwarded: "Total forwarded to API",
    failed: "Total API failures",
    blocked: "Total blocked",
    observation: "What to watch for",
    timeline: "Attempts in this step",
    schedule: (start, duration) => `Each lane gets one new request per step. For ${duration} steps starting at step ${start}, every forwarded call fails.`,
    phaseStatus: (attempted, next) => attempted ? `Last attempt: ${attempted} / Next step: ${next}` : `Initial state: ${next}`,
    summary: (direct, blocked) => `Without a breaker: ${direct} forwarded. With a breaker: ${blocked} blocked.`,
    reason: {
      ready: "Start before the outage to compare the two approaches.",
      openDown: "The breaker keeps calls away from the unhealthy API. Without it, calls continue to reach the API and fail.",
      openHealthy: "The API has recovered, but the breaker still blocks calls until its cooldown ends.",
      probeSucceeded: "The trial call succeeded. Normal forwarding resumes next step.",
      probeFailed: "The trial call failed, so a new cooldown begins.",
      tripped: "Consecutive failures reached the threshold. New calls will be blocked starting next step.",
      trippedOnAttempt: "The initial failure tripped the breaker, so even this request’s retry does not reach the API.",
      failing: "The API call failed. Forwarding continues until consecutive failures reach the threshold.",
      healthy: "The API is healthy and calls succeed in both lanes.",
    },
  },
} satisfies Record<Language, BreakerCopy>;

export function breakerObservation(state: BreakerState, text: BreakerCopy) {
  const { attemptedPhase, backendDown, protected: guarded, nextCircuit, attempts } = state;
  if (!attemptedPhase) return text.reason.ready;
  if (attemptedPhase === "open") return backendDown ? text.reason.openDown : text.reason.openHealthy;
  if (attemptedPhase === "half-open") return guarded.last === "success" ? text.reason.probeSucceeded : text.reason.probeFailed;
  if (guarded.last === "blocked" && attempts.protected.length > 1) return text.reason.trippedOnAttempt;
  if (nextCircuit.phase === "open") return text.reason.tripped;
  return backendDown ? text.reason.failing : text.reason.healthy;
}

export type { BreakerCopy };
