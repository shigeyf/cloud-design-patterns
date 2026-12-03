import { useState } from "react";
import type { Language } from "../../app/language";
import {
  backendCapacity, defaultRateLimitingConfig, imposedRetryAfter, pacingRates, simulateRateLimiting,
  type RateLimitingConfig, type RateSnapshot,
} from "./model";
import "./demo.css";

const copy = {
  ja: {
    instructions: "要求は 0 秒にすべて用意されます。一括送信と、上流でキューに保持して少しずつ送る場合を比較します。設定を変えると新しい比較を 0 秒から表示します。",
    offered: "最初の要求件数",
    pace: "上流から送る上限（件 / 秒）",
    impose: `開始時に下流で 429 を発生させる（${imposedRetryAfter} 秒間）`,
    next: "1 秒進める",
    reset: "開始時点に戻す",
    done: "上流のキューが空になりました。",
    direct: "一括送信（再送なし）",
    paced: "上流で送信ペースを制御",
    caller: "呼び出し元",
    route: "要求の経路",
    queue: "上流のキュー",
    release: "下流へ送信",
    backend: "下流 API",
    paused: "送信停止中",
    directFlow: "全件を最初に送信します。下流の 429 で拒否された要求は再送しません。",
    pacedFlow: "送信枠がある分だけ要求を送ります。429 を受けた要求はキューに残します。",
    sent: "この秒に送信",
    accepted: "この秒に受理",
    delivered: "累計の受理",
    rejected: "この秒の 429 応答",
    dropped: "再送せず終了",
    backlog: "送信側で待機中",
    wait: "累計の待ち",
    pause: (time: number) => `Retry-After に従い、${time} 秒まで上流の送信を停止します。`,
    time: (value: number) => `経過: ${value} 秒`,
    requestSeconds: (value: number) => `${value} 件・秒`,
    budget: (active: number) => `両レーンの下流容量: 通常は ${backendCapacity} 件 / 秒。この秒は ${active} 件。`,
    tradeoff: "拒否を減らす代わりにキューで待つ",
    explanation: "「累計の待ち」は、送信側で各要求が待った秒数の合計です。送信ペースが低いほど、キューを空にする時間が延びます。実際のシステムではキューの上限や、送信量の調整、再試行の打ち切りも設計します。",
    status: (time: number, sent: number, backlog: number) => `${time} 秒。送信ペースの制御: ${sent} 件送信、${backlog} 件待機。`,
  },
  en: {
    instructions: "All requests are ready at 0 seconds. Compare a single burst with an upstream queue that sends a few requests at a time. Changing a setting starts a new comparison at 0 seconds.",
    offered: "Requests ready at the start",
    pace: "Upstream send limit (requests per second)",
    impose: `Impose backend 429 responses for the first ${imposedRetryAfter} seconds`,
    next: "Advance 1 second",
    reset: "Back to start",
    done: "The upstream queue is empty.",
    direct: "Single burst (no retries)",
    paced: "Paced upstream",
    caller: "Caller",
    route: "Request route",
    queue: "Upstream queue",
    release: "Send to backend",
    backend: "Backend API",
    paused: "Sending paused",
    directFlow: "Send all requests at once. Requests that receive a backend 429 are not retried.",
    pacedFlow: "Release only as many requests as the send limit allows. Keep any requests that receive a 429 in the upstream queue.",
    sent: "Sent this second",
    accepted: "Accepted this second",
    delivered: "Total accepted",
    rejected: "429s this second",
    dropped: "Dropped without retry",
    backlog: "Upstream backlog",
    wait: "Total queue wait",
    pause: (time: number) => `The sender pauses until ${time} s to honor Retry-After.`,
    time: (value: number) => `Elapsed: ${value} s`,
    requestSeconds: (value: number) => `${value} request·s`,
    budget: (active: number) => `Identical backend capacity in both lanes: normally ${backendCapacity} requests/s, ${active} this second.`,
    tradeoff: "Fewer rejections, more time in the queue",
    explanation: "Total queue wait adds up how many seconds all requests have spent upstream. Slower pacing takes longer to clear the queue. Real systems also need backlog bounds, rate adjustment, and limits on retries.",
    status: (time: number, sent: number, backlog: number) => `${time} s. Paced sender: ${sent} sent, ${backlog} queued.`,
  },
} satisfies Record<Language, unknown>;

const bursts = Array.from({ length: 12 }, (_, index) => index + 1);
type RateText = typeof copy[Language];

function RateLane({ kind, snapshot, run, text }: { kind: "direct" | "paced"; snapshot: RateSnapshot; run: number; text: RateText }) {
  const { sent, accepted, delivered, rejection } = snapshot[kind];
  const paced = kind === "paced" ? snapshot.paced : null;
  const paused = paced !== null && paced.resumeAt !== null && sent === 0;

  return (
    <section className="panel lane">
      <h3>{text[kind]}</h3>
      <p>{kind === "direct" ? text.directFlow : text.pacedFlow}</p>
      <figure className="rate-limiting-route" aria-label={text.route}>
        <div className="rate-limiting-node">
          <strong>{paced ? text.queue : text.caller}</strong>
          {paced && <>
            <span>{text.backlog}: {paced.backlog}</span>
            <span className="rate-limiting-tokens" aria-hidden="true">
              {Array.from({ length: paced.backlog }, (_, index) => <i key={index} />)}
            </span>
          </>}
        </div>
        <div className="rate-limiting-release">
          <span>{paused ? text.paused : text.release}: {sent}</span>
          <span className={`rate-limiting-track${paused ? " rate-limiting-paused" : ""}`} aria-hidden="true">
            {sent > 0 && <i key={`${run}-${snapshot.time}`} />}
          </span>
        </div>
        <div className="rate-limiting-node">
          <strong>{text.backend}</strong>
          <span>{text.accepted}: {accepted}</span>
          {rejection && <span className="bad">{rejection.status} × {rejection.count}</span>}
        </div>
      </figure>
      <dl className="metrics">
        <div><dt>{text.sent}</dt><dd>{sent}</dd></div>
        <div><dt>{text.accepted}</dt><dd>{accepted}</dd></div>
        <div><dt>{text.delivered}</dt><dd>{delivered}</dd></div>
        <div><dt>{text.rejected}</dt><dd>{rejection?.count ?? 0}</dd></div>
        {paced ? <>
          <div><dt>{text.backlog}</dt><dd>{paced.backlog}</dd></div>
          <div><dt>{text.wait}</dt><dd>{text.requestSeconds(paced.queueWait)}</dd></div>
        </> : <div><dt>{text.dropped}</dt><dd>{snapshot.direct.dropped}</dd></div>}
      </dl>
      {rejection && <p><strong className="bad">{rejection.status} Too Many Requests</strong><br />
        <code>Retry-After: {rejection.retryAfter}</code></p>}
      {paced && paced.resumeAt !== null && <p className="wait">{text.pause(paced.resumeAt)}</p>}
    </section>
  );
}

export function RateLimitingDemo({ language }: { language: Language }) {
  const text = copy[language];
  const [config, setConfig] = useState(defaultRateLimitingConfig);
  const [second, setSecond] = useState(0);
  const [run, setRun] = useState(0);
  const frames = simulateRateLimiting(config);
  const snapshot = frames[second];
  const { time, capacity, paced } = snapshot;
  const finished = second === frames.length - 1;
  const reset = () => {
    setSecond(0);
    setRun(current => current + 1);
  };
  const configure = (next: RateLimitingConfig) => {
    setConfig(next);
    reset();
  };

  return (
    <div className="demo rate-limiting-learning">
      <div className="panel settings">
        <p>{text.instructions}</p>
        <div className="field-grid">
          <label className="field">
            {text.offered}
            <select value={config.offered} onChange={event => configure({ ...config, offered: Number(event.currentTarget.value) })}>
              {bursts.map(count => <option key={count}>{count}</option>)}
            </select>
          </label>
          <label className="field">
            {text.pace}
            <select value={config.pace} onChange={event => {
              const rate = pacingRates.find(value => value === Number(event.currentTarget.value));
              if (rate !== undefined) configure({ ...config, pace: rate });
            }}>
              {pacingRates.map(rate => <option key={rate}>{rate}</option>)}
            </select>
          </label>
        </div>
        <label className="inline-check">
          <input type="checkbox" checked={config.imposeCooldown} onChange={event => configure({ ...config, imposeCooldown: event.currentTarget.checked })} />
          {text.impose}
        </label>
        <div className="button-row">
          <button type="button" className="primary" disabled={finished} onClick={() => setSecond(current => Math.min(current + 1, frames.length - 1))}>{text.next}</button>
          <button type="button" onClick={reset}>{text.reset}</button>
          <strong>{text.time(time)}</strong>
        </div>
        {finished && <p>{text.done}</p>}
        <p className="sr-only" role="status">{text.status(time, paced.sent, paced.backlog)} {
          paced.resumeAt !== null ? text.pause(paced.resumeAt) : finished ? text.done : ""
        }</p>
      </div>
      <p className="muted">{text.budget(capacity)}</p>
      <div className="comparison">
        <RateLane kind="direct" snapshot={snapshot} run={run} text={text} />
        <RateLane kind="paced" snapshot={snapshot} run={run} text={text} />
      </div>
      <section className="panel observation">
        <h3>{text.tradeoff}</h3>
        <p>{text.explanation}</p>
      </section>
    </div>
  );
}
