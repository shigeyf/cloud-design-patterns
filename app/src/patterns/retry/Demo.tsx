import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Language } from "../../app/language";
import { revealRequestFlow } from "../../simulation/revealRequestFlow";
import { useSimulation } from "../../simulation/useSimulation";
import { defaultRetryConfig, retryModel, transientRecoveryTime, type RetryAttempt, type RetryScenario } from "./model";
import "./retry.css";

type RetryText = {
  scenarios: Record<RetryScenario, [name: string, description: string]>;
  outcomes: Record<RetryAttempt["outcome"], string>;
  scenario: string;
  demoTitle: string;
  limit: string;
  limitHint: string;
  send: string;
  instructions: string;
  reset: string;
  direct: string;
  retry: string;
  caller: string;
  noCallerRetry: string;
  proxy: string;
  backend: string;
  idle: string;
  callerWaiting: string;
  exhausted: string;
  notRetryable: string;
  stopped: string;
  response: string;
  requests: readonly [string, string];
  attempts: readonly [string, string];
  waitTime: readonly [string, string];
  attempt: (number: number) => string;
  at: (seconds: number) => string;
  duration: (seconds: number) => string;
  waitFor: (seconds: number) => string;
  nextTry: string;
  backoff: (seconds: number, next: number) => string;
  announcement: (number: number, time: string, outcome: string, status: string) => string;
};

const copy = {
  ja: {
    scenarios: {
      normal: ["正常（200）", "バックエンド API は最初から正常です。"],
      transient: ["一時障害（503）", `バックエンド API は t=${transientRecoveryTime} 秒に復旧します。`],
      throttled: ["一時的なレート超過（429）", `バックエンド API は 429 と Retry-After: ${transientRecoveryTime} を返します。プロキシは指定された時間以上待ってから再試行します。`],
      persistent: ["継続障害（503）", "デモ中は復旧しません。503 が続くと、再試行しても成功せず、負荷と待ち時間が増えます。"],
      "bad-request": ["再試行対象外（400）", "不正な要求です。同じ内容を送り直しても直らないため、プロキシは再試行しません。"],
    },
    outcomes: { success: "成功", failure: "失敗" },
    scenario: "シナリオ",
    demoTitle: "リトライプロキシ型の再試行",
    limit: "プロキシの最大再試行回数",
    limitHint: "（初回を除く）",
    send: "要求を1回送る",
    instructions: "初回は t=0 秒です。再試行するのはプロキシだけで、対象はこの例では 429 と 503 に限ります。待ち時間は1秒から始まり、再試行ごとに2秒、4秒と倍になります。429 の Retry-After がそれより長ければ、指定時間を優先します。時刻はデモ内の仮想時刻です。",
    reset: "リセット",
    direct: "API に直接送信（再試行なし）",
    retry: "再試行プロキシ経由",
    caller: "呼び出し元",
    noCallerRetry: "リトライ機能なし",
    proxy: "再試行プロキシ",
    backend: "バックエンド",
    idle: "未送信",
    callerWaiting: "呼び出し元は応答待ち（まだ結果は返っていません）。",
    exhausted: "プロキシが再試行上限に到達しました。",
    notRetryable: "再試行対象外のため、プロキシはそのままエラーを返しました。",
    stopped: "初回で失敗し、再試行せずに終了しました。",
    response: "呼び出し元への最終応答",
    requests: ["呼び出し元の", "送信数"],
    attempts: ["API への", "試行数"],
    waitTime: ["累計", "バックオフ"],
    attempt: number => `試行 ${number}`,
    at: seconds => `t=${seconds} 秒`,
    duration: seconds => `${seconds} 秒`,
    waitFor: seconds => `${seconds} 秒待機`,
    nextTry: "次の試行は",
    backoff: (seconds, next) => `${seconds} 秒待機 → 次の試行は t=${next} 秒`,
    announcement: (number, time, outcome, status) => `試行 ${number}、${time}：${outcome}。${status}`,
  },
  en: {
    scenarios: {
      normal: ["Healthy (200)", "The backend API is healthy from the start."],
      transient: ["Transient fault (503)", `The backend API recovers at t=${transientRecoveryTime} s.`],
      throttled: ["Temporary rate limit (429)", `The backend API returns 429 with Retry-After: ${transientRecoveryTime}. The proxy waits at least that long before retrying.`],
      persistent: ["Persistent outage (503)", "The backend does not recover during the demo. Retrying adds load and wait time but cannot make the calls succeed."],
      "bad-request": ["Not retryable (400)", "The request is invalid. The proxy does not retry because resending the same request will not fix it."],
    },
    outcomes: { success: "Succeeded", failure: "Failed" },
    scenario: "Scenario",
    demoTitle: "Retry with a proxy",
    limit: "Proxy retry limit",
    limitHint: "(excluding the first attempt)",
    send: "Send one request",
    instructions: "The first attempt is at t=0. Only the proxy retries, and in this example only on 429 or 503. It waits 1 second before the first retry, then doubles the delay to 2, 4, and so on. If a 429 Retry-After is longer, the proxy honors that delay. Times are simulated.",
    reset: "Reset",
    direct: "Direct to API (no retries)",
    retry: "Via a retry proxy",
    caller: "Caller",
    noCallerRetry: "No retry logic",
    proxy: "Retry proxy",
    backend: "Backend",
    idle: "Not sent",
    callerWaiting: "The caller is still waiting for its response.",
    exhausted: "The proxy reached its retry limit.",
    notRetryable: "The proxy returned the error without retrying because it was not retryable.",
    stopped: "The first attempt failed. No retry was made.",
    response: "Final response to caller",
    requests: ["Requests", "from caller"],
    attempts: ["Attempts", "to API"],
    waitTime: ["Total", "backoff"],
    attempt: number => `Attempt ${number}`,
    at: seconds => `t=${seconds} s`,
    duration: seconds => `${seconds} s`,
    waitFor: seconds => `Wait ${seconds} s`,
    nextTry: "next attempt at",
    backoff: (seconds, next) => `Wait ${seconds} s → next attempt at t=${next} s`,
    announcement: (number, time, outcome, status) => `Attempt ${number}, ${time}: ${outcome}. ${status}`,
  },
} satisfies Record<Language, RetryText>;

const scenarios: readonly RetryScenario[] = ["normal", "transient", "throttled", "persistent", "bad-request"];
const retryLimits = [0, 1, 2, 3, 4, 5, 6];

function RequestTrack({ outbound, response, hop }: {
  outbound?: number;
  response?: RetryAttempt;
  hop: "caller" | "api";
}) {
  return (
    <span className={`request-track retry-${hop}-track`} aria-hidden="true">
      {outbound !== undefined && <i key={outbound} className="retry-request" />}
      {response && <i key={`response-${response.time}`} className={`retry-request retry-response ${response.outcome === "success" ? "good" : "bad"}`} />}
    </span>
  );
}

function RetryLane({ title, attempts, nextAt, response, latestStep, status, text, viaProxy = false }: {
  title: string;
  attempts: readonly RetryAttempt[];
  nextAt: number | null;
  response?: RetryAttempt;
  latestStep: number;
  status: string;
  text: RetryText;
  viaProxy?: boolean;
}) {
  const last = attempts.at(-1);
  const isSending = latestStep === 1;
  return (
    <Card role="region" aria-label={title} className="retry-lane lane p-4">
      <h3>{title}</h3>
      <div className="retry-flow">
        <div className={`retry-route${viaProxy ? " retry-route-proxy" : ""}`} data-first={isSending || undefined}
          data-request-flow={viaProxy ? "primary" : "baseline"}>
          <span className="attempt-node retry-caller"><span>{text.caller}</span><small>{text.noCallerRetry}</small></span>
          <RequestTrack hop="caller" outbound={isSending ? latestStep : undefined} response={response} />
          {viaProxy && <>
            <span className="attempt-node retry-proxy">{text.proxy}</span>
            <RequestTrack hop="api" outbound={last ? latestStep : undefined} response={last} />
          </>}
          <span className="attempt-node retry-backend"><span>{text.backend}</span>{" "}<span>API</span></span>
        </div>
      </div>
      <div className="retry-outcome">
        <p>{response
          ? <>{text.response}: <strong className={response.outcome === "success" ? "good" : "bad"}>{text.outcomes[response.outcome]} ({response.status})</strong></>
          : last ? text.callerWaiting : text.idle}</p>
        {status && <p className="muted">{status}</p>}
      </div>
      <dl className="metrics">
        <RetryMetric label={text.requests} value={last ? 1 : 0} />
        <RetryMetric label={text.attempts} value={attempts.length} />
        <RetryMetric label={text.waitTime} value={text.duration(last?.time ?? 0)} />
      </dl>
      {last && <div className="retry-results"><ol className="retry-timeline">
        {attempts.map((attempt, index) => {
          const { time, outcome, status } = attempt;
          const following = attempts[index + 1]?.time ?? nextAt;
          return (
            <li key={time} className={`attempt-${outcome}`}>
              <span className="attempt-number">
                <span>{text.attempt(index + 1)}</span>{" "}<span>{text.at(time)}</span>
              </span>
              <strong>{text.outcomes[outcome]} ({status})</strong>
              {status === 429 && <code>Retry-After: {attempt.retryAfter}</code>}
              {following !== null && <span className="backoff">
                <span>{text.waitFor(following - time)} →</span>{" "}<span>{text.nextTry}</span>{" "}<span>{text.at(following)}</span>
              </span>}
            </li>
          );
        })}
      </ol></div>}
    </Card>
  );
}

function RetryMetric({ label: [start, end], value }: { label: RetryText["requests"]; value: number | string }) {
  return <div><dt><span>{start}</span>{" "}<span>{end}</span></dt><dd>{value}</dd></div>;
}

export function RetryDemo({ language }: { language: Language }) {
  const text = copy[language];
  // The first attempt can animate four hops (440 ms each) before the next retry.
  const { config, current, configure, controls } = useSimulation(retryModel, defaultRetryConfig, 1900);
  const { attempts, nextAttemptAt, time, callerResponse, step } = current;
  const first = attempts[0];
  const last = attempts.at(-1);
  const directStatus = first?.outcome === "failure" ? text.stopped : "";
  const retryStatus = !last ? ""
    : nextAttemptAt !== null ? text.backoff(nextAttemptAt - time, nextAttemptAt)
    : last.status === 400 ? text.notRetryable
    : callerResponse?.outcome === "failure" ? text.exhausted : "";
  const callerStatus = callerResponse
    ? `${text.response}: ${text.outcomes[callerResponse.outcome]} (${callerResponse.status})`
    : text.callerWaiting;

  return (
    <div className="demo retry-demo">
      <h3>{text.demoTitle}</h3>
      <Card className="retry-settings p-4">
        <div className="retry-field">
          <Label htmlFor="retry-scenario">{text.scenario}</Label>
          <NativeSelect id="retry-scenario" value={config.scenario} onChange={event => {
            const scenario = scenarios.find(value => value === event.currentTarget.value);
            if (scenario) configure({ ...config, scenario });
          }}>
            {scenarios.map(scenario => <NativeSelectOption key={scenario} value={scenario}>{text.scenarios[scenario][0]}</NativeSelectOption>)}
          </NativeSelect>
        </div>
        <div className="retry-field">
          <Label htmlFor="retry-limit"><span>{text.limit}</span>{" "}<span>{text.limitHint}</span></Label>
          <NativeSelect id="retry-limit" value={config.retryLimit} onChange={event => configure({ ...config, retryLimit: Number(event.currentTarget.value) })}>
            {retryLimits.map(limit => <NativeSelectOption key={limit} value={limit}>{limit}</NativeSelectOption>)}
          </NativeSelect>
        </div>
        <p className="retry-scenario muted">{text.scenarios[config.scenario][1]}</p>
        <p className="retry-scenario muted">{text.instructions}</p>
        <div className="button-row">
          <Button type="button" className="min-h-11" disabled={step > 0} onClick={event => {
            revealRequestFlow(event.currentTarget);
            controls.toggle();
          }}>{text.send}</Button>
          <Button type="button" className="min-h-11" variant="outline" onClick={controls.reset}>{text.reset}</Button>
        </div>
        <p className="sr-only" role="status">
          {last ? text.announcement(attempts.length, text.at(time), `${text.outcomes[last.outcome]} (${last.status})`, `${callerStatus} ${retryStatus}`.trim()) : text.idle}
        </p>
      </Card>
      <div className="comparison">
        <RetryLane title={text.direct} attempts={first ? [first] : []} nextAt={null} response={first}
          latestStep={step} status={directStatus} text={text} />
        <RetryLane title={text.retry} attempts={attempts} nextAt={nextAttemptAt} response={callerResponse ?? undefined}
          latestStep={step} status={retryStatus} text={text} viaProxy />
      </div>
    </div>
  );
}
