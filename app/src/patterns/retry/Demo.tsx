import { useMemo, useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => {
  const retried = changed ? control : 0;
  return {
    stages: ["要求", "待機して再試行", "バックエンド"] as const,
    metrics: [
      { label: "再試行した回数", unit: "回", before: 0, after: retried },
      { label: "最終成功", unit: "件", before: changed ? 0 : 1, after: changed ? 1 : 1 },
    ],
    observation: "初回失敗後の待機と再試行を、実際の試行ごとに確認します。",
  };
};

type AttemptState = "pending" | "failure" | "backoff" | "success";

export function RetryDemo() {
  const [retryLimit, setRetryLimit] = useState(3);
  const [failures, setFailures] = useState(2);
  const [step, setStep] = useState(0);
  const [persistent, setPersistent] = useState(false);
  const retryCount = Math.max(0, step - 1);
  const recoveredOn = persistent ? Number.POSITIVE_INFINITY : failures + 1;
  const succeeded = step >= recoveredOn;
  const exhausted = step > retryLimit && !succeeded;

  const attempts = useMemo(() => Array.from({ length: retryLimit + 1 }, (_, index) => index + 1), [retryLimit]);
  const finalAttempt = Math.min(step, retryLimit + 1);
  const attemptState = (attempt: number): AttemptState => {
    if (attempt > finalAttempt) return "pending";
    if (attempt >= recoveredOn) return "success";
    return attempt === finalAttempt ? "failure" : "backoff";
  };

  return (
    <div className="demo retry-demo">
      <section className="panel specialized-controls">
        <label>最大再試行回数<input type="range" min="1" max="6" value={retryLimit} onChange={event => {
          setRetryLimit(Number(event.currentTarget.value)); setStep(0);
        }} /><strong>{retryLimit} 回</strong></label>
        <label>初回を含む失敗回数<input type="range" min="0" max="6" value={failures} disabled={persistent} onChange={event => {
          setFailures(Number(event.currentTarget.value)); setStep(0);
        }} /><strong>{persistent ? "継続" : `${failures} 回`}</strong></label>
        <label className="inline-check"><input type="checkbox" checked={persistent} onChange={event => {
          setPersistent(event.currentTarget.checked); setStep(0);
        }} />バックエンドは復旧しない</label>
        <div className="button-row">
          <button type="button" className="primary" disabled={succeeded || exhausted}
            onClick={() => setStep(current => Math.min(current + 1, retryLimit + 1))}>次の試行</button>
          <button type="button" onClick={() => setStep(0)}>リセット</button>
        </div>
      </section>
      <div className="comparison retry-comparison">
        <section className="panel lane">
          <h3>再試行なし</h3>
          <div className="single-attempt">
            <span className="attempt-node">要求</span><i className="request-track" />
            <span className={`attempt-result ${step === 0 ? "" : failures > 0 || persistent ? "failed" : "succeeded"}`}>
              {step === 0 ? "未実行" : failures > 0 || persistent ? "500 失敗" : "200 成功"}
            </span>
          </div>
          <p className="muted">初回で失敗すると、そのまま終了します。</p>
        </section>
        <section className="panel lane">
          <h3>再試行あり</h3>
          <ol className="retry-timeline" aria-label="再試行の順序">
            {attempts.map(attempt => {
              const state = attemptState(attempt);
              return <li key={attempt} className={`attempt-${state}`}>
                <span className="attempt-number">#{attempt}</span>
                <strong>{state === "pending" ? "待機" : state === "success" ? "成功" : state === "backoff" ? "再試行へ" : "失敗"}</strong>
                {state === "backoff" && attempt < retryLimit + 1 && <span className="backoff">待機 {2 ** Math.max(0, attempt - 1)} 秒</span>}
              </li>;
            })}
          </ol>
          <p className={succeeded ? "good" : exhausted ? "bad" : "wait"}>
            {succeeded ? `試行 #${recoveredOn} で復旧しました。` : exhausted ? "再試行上限に達しました。呼び出しを停止します。" : step === 0 ? "「次の試行」から開始します。" : `現在 ${retryCount} 回再試行。`}
          </p>
        </section>
      </div>
      <section className="panel observation">
        <h3>Retry と Circuit Breaker の違い</h3>
        <p>Retry は「一時的なら再び試す」パターンです。継続障害では待機と失敗が繰り返されるため、Circuit Breaker を組み合わせて再試行自体を止めます。</p>
      </section>
    </div>
  );
}
