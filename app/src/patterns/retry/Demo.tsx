import type { Language } from "../../app/language";
import { useSimulation } from "../../simulation/useSimulation";
import { defaultRetryConfig, retryModel, transientRecoveryTime, type RetryAttempt, type RetryScenario } from "./model";

type RetryText = {
  scenarios: Record<RetryScenario, [name: string, description: string]>;
  outcomes: Record<RetryAttempt["outcome"], string>;
  scenario: string;
  limit: string;
  send: string;
  instructions: string;
  reset: string;
  direct: string;
  retry: string;
  caller: string;
  proxy: string;
  dependency: string;
  idle: string;
  callerWaiting: string;
  exhausted: string;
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
      normal: ["正常", "依存先は最初から正常です。"],
      transient: ["一時障害", `両方とも t=0 秒に要求を送り、依存先は t=${transientRecoveryTime} 秒に復旧します。`],
      persistent: ["継続障害", "デモの間、依存先は復旧しません。"],
    },
    outcomes: { success: "成功", failure: "失敗" },
    scenario: "シナリオ",
    limit: "プロキシの最大再試行回数（初回を除く）",
    send: "要求を1回送る",
    instructions: "各レーンの呼び出し元は1回だけ送信します。再試行するのはプロキシだけです。再生の間隔は仮想時刻とは異なります。",
    reset: "リセット",
    direct: "API に直接送信（再試行なし）",
    retry: "再試行プロキシ経由",
    caller: "呼び出し元",
    proxy: "再試行プロキシ",
    dependency: "依存先 API",
    idle: "未送信",
    callerWaiting: "呼び出し元は応答待ち（まだ結果は返っていません）。",
    exhausted: "プロキシが再試行上限に到達しました。",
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
      normal: ["Healthy", "The dependency is healthy from the start."],
      transient: ["Transient fault", `Both lanes start at t=0 s. The dependency recovers at t=${transientRecoveryTime} s.`],
      persistent: ["Persistent outage", "The dependency does not recover during this demo."],
    },
    outcomes: { success: "Succeeded", failure: "Failed" },
    scenario: "Scenario",
    limit: "Proxy retry limit (excluding the first attempt)",
    send: "Send one request",
    instructions: "Each caller sends once. Only the proxy retries. Playback intervals do not represent simulated time.",
    reset: "Reset",
    direct: "Direct to API (no retries)",
    retry: "Via a retry proxy",
    caller: "Caller",
    proxy: "Retry proxy",
    dependency: "Dependency API",
    idle: "Not sent",
    callerWaiting: "The caller is still waiting for its response.",
    exhausted: "The proxy reached its retry limit.",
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

const scenarios: readonly RetryScenario[] = ["normal", "transient", "persistent"];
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
        <span className="attempt-node">{text.caller}</span>
        <RequestTrack hop="caller" outbound={isSending ? latestStep : undefined} response={response} />
        {viaProxy && <>
          <span className="attempt-node">{text.proxy}</span>
          <RequestTrack hop="api" outbound={last ? latestStep : undefined} response={last} />
        </>}
        <span className="attempt-node">{text.dependency}</span>
      </div>
      <p>{response
        ? <>{text.response}: <strong className={response.outcome === "success" ? "good" : "bad"}>{text.outcomes[response.outcome]}</strong></>
        : last ? text.callerWaiting : text.idle}</p>
      {status && <p className="muted">{status}</p>}
      <dl className="metrics">
        <div><dt>{text.requests}</dt><dd>{last ? 1 : 0}</dd></div>
        <div><dt>{text.attempts}</dt><dd>{attempts.length}</dd></div>
        <div><dt>{text.waitTime}</dt><dd>{text.duration(last?.time ?? 0)}</dd></div>
      </dl>
      {last && <ol className="retry-timeline">
        {attempts.map(({ time, outcome }, index) => {
          const following = attempts[index + 1]?.time ?? nextAt;
          return (
            <li key={time} className={`attempt-${outcome}`}>
              <span className="attempt-number">{text.attempt(index + 1)} · {text.at(time)}</span>
              <strong>{text.outcomes[outcome]}</strong>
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
    : callerResponse?.outcome === "failure" ? text.exhausted : "";
  const callerStatus = callerResponse
    ? `${text.response}: ${text.outcomes[callerResponse.outcome]}`
    : text.callerWaiting;

  return (
    <div className="demo retry-demo">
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
          {last ? text.announcement(attempts.length, text.at(time), text.outcomes[last.outcome], `${callerStatus} ${retryStatus}`.trim()) : text.idle}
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
