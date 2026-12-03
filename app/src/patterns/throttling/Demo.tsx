import { useState } from "react";
import type { Language } from "../../app/language";
import { defaultThrottlingConfig, simulateThrottling, type ThrottlingConfig } from "./model";
import "./demo.css";

const copy = {
  ja: {
    instructions: "各レーンで、同じ件数の要求が時間窓の開始時に一斉に到着します。設定を変えると新しいバーストを送信します。同じ条件でもう一度送ることもできます。",
    offered: "一斉に送る件数",
    capacity: "下流の安全容量（1 窓あたりの件数）",
    window: "時間窓の長さ",
    unprotected: "スロットリングなし",
    protected: "サーバーでスロットリング",
    allForwarded: "受け付け側では制限しません。容量を超えた要求も下流に届きますが、下流の処理結果はここでは判定しません。",
    protectedFlow: "受け付け側が安全容量までを下流に転送し、超過分はその場で拒否します。",
    forwarded: "下流へ転送",
    excess: "容量を超えて下流に到着",
    headroom: "下流の残り枠",
    rejected: "下流に届かず拒否",
    replay: "同じバーストを再送",
    burst: (number: number) => `バースト ${number}`,
    caller: "呼び出し元",
    flow: "バーストの経路",
    admission: "受け付け境界",
    passThrough: "受け付け制限なし",
    backend: "下流 API",
    rejectPath: "拒否された要求",
    requests: (count: number) => `${count} 件`,
    noRejection: "容量内のため拒否なし。Retry-After も返しません。",
    retryAfter: (seconds: number) => `次の時間窓まで ${seconds} 秒待つように案内します。再送はこのデモでは行いません。`,
    seconds: (value: number) => `${value} 秒`,
    budget: (value: number) => `下流の安全容量は両レーンとも 1 窓あたり ${value} 件`,
    tradeoff: "下流の負荷と呼び出し側の待ち",
    explanation: "下流への余分な呼び出しを防ぐ代わりに、過剰分の呼び出し元にエラーが返ります。サーバーは拒否分をキューに保持しません。時間窓が切り替わっても、再送が成功する保証はありません。",
    status: (forwarded: number, rejected: number) => `スロットリング: ${forwarded} 件を下流へ転送、${rejected} 件を拒否。`,
  },
  en: {
    instructions: "The same burst arrives in both lanes at the start of a time window. Changing a setting sends a new burst. You can also replay the same burst.",
    offered: "Requests in the burst",
    capacity: "Safe backend capacity (requests per window)",
    window: "Window length",
    unprotected: "Without throttling",
    protected: "Server-side throttling",
    allForwarded: "The server passes all requests through, including any above safe capacity. This lane does not predict the backend response.",
    protectedFlow: "The server forwards up to safe capacity and rejects excess requests at the door.",
    forwarded: "Forwarded to backend",
    excess: "Reached backend above capacity",
    headroom: "Remaining backend slots",
    rejected: "Rejected before backend",
    replay: "Replay burst",
    burst: (number: number) => `Burst ${number}`,
    caller: "Caller",
    flow: "Burst route",
    admission: "Admission boundary",
    passThrough: "No admission check",
    backend: "Backend API",
    rejectPath: "Rejected work",
    requests: (count: number) => `${count} requests`,
    noRejection: "Within capacity: no rejections and no Retry-After header.",
    retryAfter: (seconds: number) => `Callers are asked to wait ${seconds} s until the next window. This demo does not resend requests.`,
    seconds: (value: number) => `${value} s`,
    budget: (value: number) => `Same safe backend capacity in both lanes: ${value} requests per window`,
    tradeoff: "Backend load versus caller wait",
    explanation: "The server avoids excess backend calls at the cost of returning errors to some callers. It does not queue rejected work. A new window does not guarantee that a retry will succeed.",
    status: (forwarded: number, rejected: number) => `With throttling: ${forwarded} forwarded to backend, ${rejected} rejected.`,
  },
} satisfies Record<Language, unknown>;

const bursts = Array.from({ length: 16 }, (_, index) => index);
const capacities = Array.from({ length: 10 }, (_, index) => index + 1);
const windows = [1, 2, 5];
type ThrottlingText = typeof copy[Language];

function FlowTrack({ active, rejected = false }: { active: boolean; rejected?: boolean }) {
  return (
    <span className={`throttling-track${rejected ? " throttling-reject-track" : ""}`} aria-hidden="true">
      {active && <i />}
    </span>
  );
}

function AdmissionFlow({ offered, forwarded, rejected, burst, text }: {
  offered: number;
  forwarded: number;
  rejected?: number;
  burst: number;
  text: ThrottlingText;
}) {
  return (
    <figure className="throttling-flow" aria-label={text.flow}>
      <div className="throttling-node">
        <strong>{text.caller}</strong><span>{text.requests(offered)}</span>
      </div>
      <FlowTrack key={`arrivals-${burst}`} active={offered > 0} />
      <div className={`throttling-node${rejected !== undefined ? " throttling-boundary" : ""}`}>
        <strong>{rejected === undefined ? text.passThrough : text.admission}</strong>
      </div>
      <div className={`throttling-branches${rejected !== undefined ? " throttling-fork" : ""}`}>
        <div className="throttling-branch">
          <FlowTrack key={`forwarded-${burst}`} active={forwarded > 0} />
          <div className="throttling-node">
            <strong>{text.backend}</strong><span>{text.forwarded}: {forwarded}</span>
          </div>
        </div>
        {rejected !== undefined && (
          <div className="throttling-branch">
            <FlowTrack key={`rejected-${burst}`} active={rejected > 0} rejected />
            <div className="throttling-node throttling-reject">
              <strong>{text.rejectPath}</strong><span>{text.requests(rejected)}{rejected > 0 && " · 429"}</span>
            </div>
          </div>
        )}
      </div>
    </figure>
  );
}

export function ThrottlingDemo({ language }: { language: Language }) {
  const text = copy[language];
  const [config, setConfig] = useState(defaultThrottlingConfig);
  const [burst, setBurst] = useState(1);
  const { capacity, unprotected, protected: guarded } = simulateThrottling(config);
  const { rejection } = guarded;
  const retryHeader = rejection && `Retry-After: ${rejection.retryAfter}`;
  const replay = () => setBurst(current => current + 1);
  const configure = (next: ThrottlingConfig) => {
    setConfig(next);
    replay();
  };

  return (
    <div className="demo throttling-learning">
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
            {text.capacity}
            <select value={config.capacity} onChange={event => configure({ ...config, capacity: Number(event.currentTarget.value) })}>
              {capacities.map(count => <option key={count}>{count}</option>)}
            </select>
          </label>
          <label className="field">
            {text.window}
            <select value={config.windowSeconds} onChange={event => configure({ ...config, windowSeconds: Number(event.currentTarget.value) })}>
              {windows.map(seconds => <option key={seconds} value={seconds}>{text.seconds(seconds)}</option>)}
            </select>
          </label>
        </div>
        <div className="button-row">
          <button type="button" className="primary" onClick={replay}>{text.replay}</button>
          <strong>{text.burst(burst)}</strong>
        </div>
        <p className="sr-only" role="status">{text.burst(burst)}. {text.status(guarded.forwarded, rejection?.count ?? 0)} {retryHeader}</p>
      </div>
      <p className="muted">{text.budget(capacity)}</p>
      <div className="comparison">
        <section className="panel lane">
          <h3>{text.unprotected}</h3>
          <p>{text.allForwarded}</p>
          <AdmissionFlow offered={config.offered} forwarded={unprotected.forwarded} burst={burst} text={text} />
          <dl className="metrics">
            <div><dt>{text.forwarded}</dt><dd>{unprotected.forwarded}</dd></div>
            <div><dt>{text.excess}</dt><dd>{unprotected.aboveCapacity}</dd></div>
          </dl>
        </section>
        <section className="panel lane">
          <h3>{text.protected}</h3>
          <p>{text.protectedFlow}</p>
          <AdmissionFlow offered={config.offered} forwarded={guarded.forwarded} rejected={rejection?.count ?? 0} burst={burst} text={text} />
          <dl className="metrics">
            <div><dt>{text.forwarded}</dt><dd>{guarded.forwarded}</dd></div>
            <div><dt>{text.headroom}</dt><dd>{guarded.unusedCapacity}</dd></div>
            <div><dt>{text.rejected}</dt><dd>{rejection?.count ?? 0}</dd></div>
          </dl>
          {rejection ? (
            <p><strong className="bad">{rejection.status} Too Many Requests</strong><br />
              <code>{retryHeader}</code> — {text.retryAfter(rejection.retryAfter)}</p>
          ) : <p>{text.noRejection}</p>}
        </section>
      </div>
      <section className="panel observation">
        <h3>{text.tradeoff}</h3>
        <p>{text.explanation}</p>
      </section>
    </div>
  );
}
