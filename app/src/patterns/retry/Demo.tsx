import type { Language } from "../../app/language";
import { useSimulation } from "../../simulation/useSimulation";
import { defaultRetryConfig, retryModel, transientRecoveryTime, type RetryAttempt, type RetryScenario } from "./model";

type RetryText = {
  scenarios: Record<RetryScenario, [name: string, description: string]>;
  outcomes: Record<RetryAttempt["outcome"], string>;
  scenario: string;
  limit: string;
  next: string;
  reset: string;
  direct: string;
  retry: string;
  caller: string;
  dependency: string;
  idle: string;
  exhausted: string;
  stopped: string;
  completed: string;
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
    limit: "最大再試行回数（初回を除く）",
    next: "次の試行",
    reset: "リセット",
    direct: "再試行なし",
    retry: "再試行あり",
    caller: "呼び出し元",
    dependency: "依存先 API",
    idle: "未実行。「次の試行」で開始します。",
    exhausted: "再試行上限に達したため、失敗で終了しました。",
    stopped: "初回で失敗し、再試行せずに終了しました。",
    completed: "成功したため、これ以上の呼び出しは行いません。",
    attempts: "累計試行回数",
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
    limit: "Maximum retries (excluding the first attempt)",
    next: "Next attempt",
    reset: "Reset",
    direct: "Without retries",
    retry: "With retries",
    caller: "Caller",
    dependency: "Dependency API",
    idle: "Not started. Select Next attempt to begin.",
    exhausted: "Retry limit reached. The request finished with an error.",
    stopped: "The first attempt failed. No retry was made.",
    completed: "The request succeeded. No further calls are made.",
    attempts: "Total attempts",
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

function RetryLane({ title, attempts, nextAt, status, text }: {
  title: string;
  attempts: readonly RetryAttempt[];
  nextAt: number | null;
  status: string;
  text: RetryText;
}) {
  const last = attempts.at(-1);
  return (
    <section className="panel lane" aria-label={title}>
      <h3>{title}</h3>
      <div className="retry-route">
        <span className="attempt-node">{text.caller}</span>
        <span className="request-track" aria-hidden="true">
          {last && <i key={attempts.length} className={`retry-request ${last.outcome === "success" ? "good" : "bad"}`} />}
        </span>
        <span className="attempt-node">{text.dependency}</span>
      </div>
      <p>{status}</p>
      <dl className="metrics">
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
  const { attempts, nextAttemptAt, time } = current;
  const first = attempts[0];
  const last = attempts.at(-1);
  const done = nextAttemptAt === null;
  const directStatus = !first ? text.idle : first.outcome === "success" ? text.completed : text.stopped;
  const retryStatus = !last ? text.idle
    : last.outcome === "success" ? text.completed
    : nextAttemptAt === null ? text.exhausted : text.backoff(nextAttemptAt - time, nextAttemptAt);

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
        <div className="button-row">
          <button type="button" className="primary" aria-disabled={done} onClick={() => {
            if (!done) controls.advance();
          }}>{text.next}</button>
          <button type="button" onClick={controls.reset}>{text.reset}</button>
        </div>
        <p className="sr-only" role="status">
          {last ? text.announcement(attempts.length, text.at(time), text.outcomes[last.outcome], retryStatus) : text.idle}
        </p>
      </div>
      <div className="comparison">
        <RetryLane title={text.direct} attempts={first ? [first] : []} nextAt={null} status={directStatus} text={text} />
        <RetryLane title={text.retry} attempts={attempts} nextAt={nextAttemptAt} status={retryStatus} text={text} />
      </div>
    </div>
  );
}
