import { useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => {
  const incoming = changed ? 10 : control;
  const accepted = Math.min(incoming, control);
  return {
    stages: ["利用者", "クォータ判定", "API"] as const,
    metrics: [
      { label: "受理", unit: "件", before: incoming, after: accepted },
      { label: "429 拒否", unit: "件", before: 0, after: incoming - accepted },
    ],
    observation: "利用者ごとの時間窓を使い、上限を超えた要求だけを429で止めます。",
  };
};

type Principal = "A" | "B";
export function RateLimitingDemo() {
  const [limit, setLimit] = useState(3);
  const [used, setUsed] = useState<Record<Principal, number>>({ A: 0, B: 0 });
  const [last, setLast] = useState<{ principal: Principal; accepted: boolean; sequence: number } | null>(null);
  const request = (principal: Principal) => setUsed(current => {
    const accepted = current[principal] < limit;
    setLast({ principal, accepted, sequence: Date.now() });
    return accepted ? { ...current, [principal]: current[principal] + 1 } : current;
  });
  return (
    <div className="demo rate-demo">
      <section className="panel specialized-controls">
        <label>1利用者の上限<input type="range" min="1" max="6" value={limit} onChange={event => {
          setLimit(+event.currentTarget.value); setUsed({ A: 0, B: 0 }); setLast(null);
        }} /><strong>{limit} 回 / 10秒</strong></label>
        <button type="button" onClick={() => { setUsed({ A: 0, B: 0 }); setLast(null); }}>窓口をリセット（10秒経過）</button>
      </section>
      <div className="rate-principals">
        {(["A", "B"] as const).map(principal => (
          <section className="panel rate-principal" key={principal}>
            <div className="rate-heading"><h3>利用者 {principal}</h3><span>{used[principal]} / {limit}</span></div>
            <div className="token-bucket" aria-label={`${principal} の使用済み ${used[principal]}`}>
              {Array.from({ length: limit }, (_, index) => <i className={index < limit - used[principal] ? "token-free" : "token-used"} key={index} />)}
            </div>
            <button type="button" onClick={() => request(principal)}>利用者 {principal} が要求</button>
            {last?.principal === principal && <div key={last.sequence} className={`rate-result ${last.accepted ? "accepted" : "rejected"}`}>
              {last.accepted ? "200 受理" : "429 Too Many Requests"}<small>{last.accepted ? "残り枠を1つ消費" : "Retry-After: 10 秒（窓リセット）"}</small>
            </div>}
          </section>
        ))}
      </div>
      <section className="panel observation">
        <h3>利用者ごとに別の上限</h3>
        <p>利用者Aが上限に達しても、利用者Bの枠はそのまま残ります。これは下流の総容量を守るスロットリングとは別の目的です。</p>
      </section>
    </div>
  );
}
