import type { Language } from "../../app/language";
import { cooldownRemaining } from "./model";
import type { BreakerSettings, BreakerState, Outcome, Phase } from "./model";

type BreakerCopy = {
  fields: Record<keyof BreakerSettings, string>;
  phases: Record<Phase, [name: string, action: string]>;
  outcomes: Record<Outcome, string>;
  retry: string;
  retryHelp: string;
  caller: string;
  callerRetry: string;
  backend: readonly [name: string, suffix: string];
  down: string;
  healthy: string;
  direct: string;
  guarded: string;
  directStatus: (retry: boolean) => string;
  purpose: string;
  consecutive: (count: number, threshold: number) => string;
  rejected: string;
  firstAttempt: string;
  retryAttempt: string;
  probeAttempt: string;
  cooldownLabel: (remaining: number, total: number) => string;
  recoveryGuide: string;
  nextProbe: (step: number, blockedSteps: number) => string;
  probeConfirmed: (nextStep: number) => string;
  avoided: (count: number) => string;
  recoveryCost: (count: number) => string;
  idle: string;
  forwarded: string;
  failed: string;
  blocked: string;
  observation: string;
  inProgress: Record<Phase, string>;
  thresholdMet: string;
  timeline: string;
  schedule: (start: number, duration: number) => string;
  phaseStatus: (attempted: string | null, next: string | null) => string;
  summary: (direct: number, blocked: number) => string;
  reason: Record<"ready" | "openDown" | "openHealthy" | "probeSucceeded" | "probeFailed" | "tripped" | "trippedOnAttempt" | "failing" | "healthy", string>;
};

export const breakerCopy = {
  ja: {
    fields: { threshold: "連続失敗のしきい値（回）", cooldown: "遮断するステップ数", outage: "障害が続くステップ数" },
    phases: { closed: ["閉", "通常転送"], open: ["開", "転送せず遮断"], "half-open": ["半開", "自動で1件だけ試す"] },
    outcomes: { success: "転送成功", failure: "転送したが API で失敗", blocked: "API に転送せず遮断" },
    retry: "呼び出し元で1回再試行する",
    retryHelp: "API から戻る赤い球は失敗応答、緑の球は成功応答です。失敗応答が戻るたびに連続失敗数を更新します。再試行を有効にすると、呼び出し元は失敗応答を受けた後、同じリクエストを同じステップ内でもう1回送ります。球の数字は試行の順番で、「1」は初回、「2」は再試行です。ブレーカーによる遮断は再試行しません。設定を切り替えるとステップ0に戻ります。",
    caller: "呼び出し元",
    callerRetry: "再試行あり",
    backend: ["バックエンド", "API"],
    down: "障害中",
    healthy: "正常",
    direct: "遮断なし",
    guarded: "サーキットブレーカーあり",
    directStatus: retry => retry ? "初回も再試行も、呼び出し元から API に直接送ります。" : "呼び出し元から API に直接送ります。",
    purpose: "目的は成功件数を増やすことではなく、障害中のバックエンドへの呼び出しを減らすことです。遮断は成功ではありませんが、応答やタイムアウトを待たずに失敗を返せるため、呼び出し元の接続や処理枠も占有しにくくなります。",
    consecutive: (count, threshold) => `連続失敗：${count} / ${threshold}`,
    rejected: "ここで遮断",
    firstAttempt: "初回",
    retryAttempt: "呼び出し元からの再試行",
    probeAttempt: "半開での試験リクエスト",
    cooldownLabel: (remaining, total) => `残り ${remaining} / ${total} ステップ`,
    recoveryGuide: "実際の遮断期間は通常、経過時間で測ります。このデモでは、リクエスト件数ではなく、シミュレーションの時間を表すステップで数えます。開の間は API に接続しないため、復旧はまだ分かりません。残りが0になると次のステップで自動的に半開になり、新規リクエスト1件を試します。成功で閉、失敗で再び開になります。",
    nextProbe: (step, blockedSteps) => blockedSteps > 0
      ? `残り ${blockedSteps} ステップは遮断。ステップ ${step} で自動で半開になり、次の新規リクエスト1件を試します。`
      : `次のステップ ${step} で自動で半開になり、新規リクエスト1件を試します。`,
    probeConfirmed: nextStep => `試験リクエストに成功し、復旧を確認しました。ステップ ${nextStep} から閉として通常転送します。`,
    avoided: count => `障害中に減らせたバックエンド呼び出し：${count} 回`,
    recoveryCost: count => `復旧していたが遮断した要求：${count} 件`,
    idle: "未実行",
    forwarded: "バックエンドへの試行累計",
    failed: "うちバックエンドで失敗",
    blocked: "手前で遮断した試行累計",
    observation: "ここに注目",
    inProgress: { closed: "呼び出し結果を待っています。", open: "遮断中です。シミュレーションの時間が進むまで待ちます。", "half-open": "試験リクエストの結果を待っています。" },
    thresholdMet: "連続失敗がしきい値に達しました。ブレーカーが開きます。",
    timeline: "このステップの試行順序",
    schedule: (start, duration) => `各方式に毎ステップ新規リクエスト1件。API はステップ ${start} から ${start + duration - 1} まで障害中で、ステップ ${start + duration} に復旧します。`,
    phaseStatus: (attempted, next) => attempted
      ? `このステップの開始時：${attempted}${next ? ` ／ 次のステップ：${next}` : ""}`
      : `開始時：${next}`,
    summary: (direct, blocked) => `対照側の転送は累計 ${direct} 件。ブレーカーによる遮断は累計 ${blocked} 件。`,
    reason: {
      ready: "障害が起きる前から再生し、両方式の動きを比べます。",
      openDown: "障害中、遮断ありでは API に転送しません。遮断なしでは API での失敗が続きます。",
      openHealthy: "バックエンドは復旧していますが、ブレーカーは開いている間は転送せず、復旧を確認できません。本来成功できた要求も、遮断期間が終わるまでは失敗します。",
      probeSucceeded: "遮断期間が終わり、自動で行った試験呼び出しが成功しました。次のステップから通常転送に戻ります。",
      probeFailed: "試験呼び出しに失敗したので、再び遮断期間に入ります。",
      tripped: "連続失敗がしきい値に達しました。次のステップから遮断します。",
      trippedOnAttempt: "初回の失敗でしきい値に達したため、この要求の再試行も API に届きません。",
      failing: "API で失敗しました。連続失敗がしきい値に達するまでは転送します。",
      healthy: "API は正常です。両方式で呼び出しが成功しました。",
    },
  },
  en: {
    fields: { threshold: "Consecutive failures to trip", cooldown: "Steps to stay open", outage: "Outage duration (steps)" },
    phases: { closed: ["Closed", "Forwarding"], open: ["Open", "Rejecting calls"], "half-open": ["Half-open", "One automatic probe"] },
    outcomes: { success: "Forwarded and succeeded", failure: "Forwarded but failed at the API", blocked: "Blocked before reaching the API" },
    retry: "Retry once from the caller",
    retryHelp: "Red dots returning from the API are failures; green dots are successes. Each failure response updates the consecutive failure count. With retries enabled, the caller sends the same request once more in the same step after receiving a failure response. The numbers on the dots show the attempt order: 1 is the initial attempt and 2 is the retry. The caller does not retry a rejection from the breaker. Changing the retry setting returns to step 0.",
    caller: "Caller",
    callerRetry: "1 retry",
    backend: ["Backend", "API"],
    down: "Down",
    healthy: "Healthy",
    direct: "Without a breaker",
    guarded: "With a circuit breaker",
    directStatus: retry => retry ? "The caller sends both the initial call and any retry directly to the API." : "The caller sends requests directly to the API.",
    purpose: "The goal is to reduce calls to an unhealthy backend, not to increase successes. A blocked request still fails, but failing fast can free caller connections and resources instead of keeping them busy until a response or timeout.",
    consecutive: (count, threshold) => `Consecutive failures: ${count} / ${threshold}`,
    rejected: "Blocked here",
    firstAttempt: "Initial request",
    retryAttempt: "Retry from caller",
    probeAttempt: "Half-open probe request",
    cooldownLabel: (remaining, total) => `${remaining} / ${total} steps left`,
    recoveryGuide: "Real breakers typically measure cooldown in elapsed time. This demo measures it in simulation steps, not request counts. While open, the breaker does not contact the API, so it cannot detect recovery. When the countdown reaches zero, the breaker goes half-open in the next step and lets one new request through as a probe. Success closes the breaker; failure reopens it.",
    nextProbe: (step, blockedSteps) => blockedSteps > 0
      ? `Blocking for ${blockedSteps} more step(s). At step ${step}, the breaker automatically goes half-open and tries one new request.`
      : `At the next step (${step}), the breaker automatically goes half-open and tries one new request.`,
    probeConfirmed: nextStep => `The probe succeeded and confirmed recovery. Normal forwarding resumes in the closed state at step ${nextStep}.`,
    avoided: count => `Fewer backend attempts during the outage: ${count}`,
    recoveryCost: count => `Requests blocked after backend recovery: ${count}`,
    idle: "Not started",
    forwarded: "Total attempts sent to the backend",
    failed: "Of those, failed at the backend",
    blocked: "Total attempts blocked before the backend",
    observation: "What to watch for",
    inProgress: { closed: "Waiting for the call result.", open: "Calls are blocked until the simulation clock advances.", "half-open": "Waiting for the probe result." },
    thresholdMet: "Consecutive failures reached the threshold. The breaker is opening.",
    timeline: "Attempts in this step",
    schedule: (start, duration) => `One new request per lane per step. The API is down from step ${start} through ${start + duration - 1} and recovers at step ${start + duration}.`,
    phaseStatus: (attempted, next) => attempted
      ? `At the start of this step: ${attempted}${next ? ` / Next step: ${next}` : ""}`
      : `Initial state: ${next}`,
    summary: (direct, blocked) => `Without a breaker: ${direct} forwarded. With a breaker: ${blocked} blocked.`,
    reason: {
      ready: "Start before the outage to compare the two approaches.",
      openDown: "The breaker keeps calls away from the unhealthy API. Without it, calls continue to reach the API and fail.",
      openHealthy: "The backend has recovered, but the open breaker is not forwarding calls and cannot observe that recovery. Requests that could have succeeded still fail until the cooldown ends.",
      probeSucceeded: "The cooldown ended and the automatic probe succeeded. Normal forwarding resumes next step.",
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

export function breakerRecovery({ step, attemptedPhase, nextCircuit }: BreakerState, text: BreakerCopy) {
  const remaining = cooldownRemaining(nextCircuit);
  if (remaining !== null) return text.nextProbe(step + remaining + 1, remaining);
  if (attemptedPhase === "half-open") return text.probeConfirmed(step + 1);
  return "";
}

export type { BreakerCopy };
