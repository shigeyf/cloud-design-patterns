import type { Language } from "../../app/language";
import { useSimulation } from "../../simulation/useSimulation";
import { defaultRetryConfig, retryModel, transientRecoveryTime, type RetryAttempt, type RetryScenario } from "./model";

type RetryText = {
  scenarios: Record<RetryScenario, [name: string, description: string]>;
  outcomes: Record<RetryAttempt["outcome"], string>;
  scenario: string;
  demoTitle: string;
  limit: string;
  send: string;
  instructions: string;
  reset: string;
  direct: string;
  retry: string;
  caller: string;
  noCallerRetry: string;
  proxy: string;
  dependency: string;
  idle: string;
  callerWaiting: string;
  exhausted: string;
  notRetryable: string;
  stopped: string;
  response: string;
  requests: string;
  attempts: string;
  waitTime: string;
  attempt: (number: number) => string;
  at: (seconds: number) => string;
  duration: (seconds: number) => string;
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
    limit: "プロキシの最大再試行回数（初回を除く）",
    send: "要求を1回送る",
    instructions: "初回は t=0 秒です。再試行するのはプロキシだけで、対象はこの例では 429 と 503 に限ります。待ち時間は1秒から始まり、再試行ごとに2秒、4秒と倍になります。429 の Retry-After がそれより長ければ、指定時間を優先します。時刻はデモ内の仮想時刻です。",
    reset: "リセット",
    direct: "API に直接送信（再試行なし）",
    retry: "再試行プロキシ経由",
    caller: "呼び出し元",
    noCallerRetry: "リトライ機能なし",
    proxy: "再試行プロキシ",
    dependency: "バックエンド API",
    idle: "未送信",
    callerWaiting: "呼び出し元は応答待ち（まだ結果は返っていません）。",
    exhausted: "プロキシが再試行上限に到達しました。",
    notRetryable: "再試行対象外のため、プロキシはそのままエラーを返しました。",
    stopped: "初回で失敗し、再試行せずに終了しました。",
    response: "呼び出し元への最終応答",
    requests: "呼び出し元の送信数",
    attempts: "API への試行数",
    waitTime: "累計バックオフ",
    attempt: number => `試行 ${number}`,
    at: seconds => `t=${seconds} 秒`,
    duration: seconds => `${seconds} 秒`,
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
    limit: "Proxy retry limit (excluding the first attempt)",
    send: "Send one request",
    instructions: "The first attempt is at t=0. Only the proxy retries, and in this example only on 429 or 503. It waits 1 second before the first retry, then doubles the delay to 2, 4, and so on. If a 429 Retry-After is longer, the proxy honors that delay. Times are simulated.",
    reset: "Reset",
    direct: "Direct to API (no retries)",
    retry: "Via a retry proxy",
    caller: "Caller",
    noCallerRetry: "No retry logic",
    proxy: "Retry proxy",
    dependency: "Backend API",
    idle: "Not sent",
    callerWaiting: "The caller is still waiting for its response.",
    exhausted: "The proxy reached its retry limit.",
    notRetryable: "The proxy returned the error without retrying because it was not retryable.",
    stopped: "The first attempt failed. No retry was made.",
    response: "Final response to caller",
    requests: "Requests from caller",
    attempts: "Attempts to API",
    waitTime: "Total backoff",
    attempt: number => `Attempt ${number}`,
    at: seconds => `t=${seconds} s`,
    duration: seconds => `${seconds} s`,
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
    <section className="panel lane" aria-label={title}>
      <h3>{title}</h3>
      <div className={`retry-route${viaProxy ? " retry-route-proxy" : ""}`} data-first={isSending || undefined}>
        <span className="attempt-node">{text.caller}<br /><small>{text.noCallerRetry}</small></span>
        <RequestTrack hop="caller" outbound={isSending ? latestStep : undefined} response={response} />
        {viaProxy && <>
          <span className="attempt-node">{text.proxy}</span>
          <RequestTrack hop="api" outbound={last ? latestStep : undefined} response={last} />
        </>}
        <span className="attempt-node">{text.dependency}</span>
      </div>
      <p>{response
        ? <>{text.response}: <strong className={response.outcome === "success" ? "good" : "bad"}>{text.outcomes[response.outcome]} ({response.status})</strong></>
        : last ? text.callerWaiting : text.idle}</p>
      {status && <p className="muted">{status}</p>}
      <dl className="metrics">
        <div><dt>{text.requests}</dt><dd>{last ? 1 : 0}</dd></div>
        <div><dt>{text.attempts}</dt><dd>{attempts.length}</dd></div>
        <div><dt>{text.waitTime}</dt><dd>{text.duration(last?.time ?? 0)}</dd></div>
      </dl>
      {last && <ol className="retry-timeline">
        {attempts.map((attempt, index) => {
          const { time, outcome, status } = attempt;
          const following = attempts[index + 1]?.time ?? nextAt;
          return (
            <li key={time} className={`attempt-${outcome}`}>
              <span className="attempt-number">{text.attempt(index + 1)} · {text.at(time)}</span>
              <strong>{text.outcomes[outcome]} ({status})</strong>
              {status === 429 && <code>Retry-After: {attempt.retryAfter}</code>}
              {following !== null && <span className="backoff">{text.backoff(following - time, following)}</span>}
            </li>
          );
        })}
      </ol>}
    </section>
  );
}

export function RetryDemo({ language }: { language: Language }) {
  const text = copy[language];
  const { config, current, configure, controls } = useSimulation(retryModel, defaultRetryConfig);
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
      <div className="panel specialized-controls">
        <label>
          {text.scenario}
          <select value={config.scenario} onChange={event => {
            const scenario = scenarios.find(value => value === event.currentTarget.value);
            if (scenario) configure({ ...config, scenario });
          }}>
            {scenarios.map(scenario => <option key={scenario} value={scenario}>{text.scenarios[scenario][0]}</option>)}
          </select>
        </label>
        <label>
          {text.limit}
          <select value={config.retryLimit} onChange={event => configure({ ...config, retryLimit: Number(event.currentTarget.value) })}>
            {retryLimits.map(limit => <option key={limit} value={limit}>{limit}</option>)}
          </select>
        </label>
        <p className="retry-scenario muted">{text.scenarios[config.scenario][1]}</p>
        <p className="retry-scenario muted">{text.instructions}</p>
        <div className="button-row">
          <button type="button" className="primary" aria-disabled={step > 0} onClick={() => {
            if (step === 0) controls.toggle();
          }}>{text.send}</button>
          <button type="button" onClick={controls.reset}>{text.reset}</button>
        </div>
        <p className="sr-only" role="status">
          {last ? text.announcement(attempts.length, text.at(time), `${text.outcomes[last.outcome]} (${last.status})`, `${callerStatus} ${retryStatus}`.trim()) : text.idle}
        </p>
      </div>
      <div className="comparison">
        <RetryLane title={text.direct} attempts={first ? [first] : []} nextAt={null} response={first}
          latestStep={step} status={directStatus} text={text} />
        <RetryLane title={text.retry} attempts={attempts} nextAt={nextAttemptAt} response={callerResponse ?? undefined}
          latestStep={step} status={retryStatus} text={text} viaProxy />
      </div>
    </div>
  );
}
