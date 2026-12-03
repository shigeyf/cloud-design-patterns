import { useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["利用者", "隔離プール", "SQL"] as const,
  metrics: [
    { label: "影響範囲", unit: "プール", before: changed ? 1 + control : 1, after: 1 },
    { label: "予約容量", unit: "件", before: 0, after: control },
  ],
  observation: "処理資源を分け、重要処理が通常処理の過負荷から守られます。",
});

export function BulkheadDemo() {
  const [batch, setBatch] = useState(12);
  const [criticalCapacity, setCriticalCapacity] = useState(4);
  return <div className="demo bulkhead-demo">
    <section className="panel specialized-controls">
      <label>通常バッチの負荷<input type="range" min="1" max="16" value={batch} onChange={e => setBatch(+e.currentTarget.value)} /><strong>{batch} 件</strong></label>
      <label>重要処理の専用枠<input type="range" min="2" max="8" value={criticalCapacity} onChange={e => setCriticalCapacity(+e.currentTarget.value)} /><strong>{criticalCapacity} 件</strong></label>
    </section>
    <div className="comparison">
      <section className="panel shared-pool"><h3>共用プール</h3><div className="pool-comparison"><div className="pool critical">重要処理 2件</div><div className="pool regular">通常処理 {batch}件</div></div><div className={`pool-saturation ${batch + 2 > 8 ? "overload" : ""}`}><strong>共有Pool</strong><span>{batch + 2} / 8</span></div><p className={batch + 2 > 8 ? "bad" : "muted"}>{batch + 2 > 8 ? "通常処理が枠を奪い、重要処理も待つ" : "安全"}</p></section>
      <section className="panel isolated-pools"><h3>Bulkhead</h3><div className="pool critical"><strong>重要処理Pool</strong><span>2 / {criticalCapacity}</span><small>通常処理から隔離</small></div><div className={`pool regular ${batch > 8 ? "overload" : ""}`}><strong>通常処理Pool</strong><span>{batch} / 8</span><small>{batch > 8 ? "このプールだけ拒否/遅延" : "安全"}</small></div></section>
    </div>
    <section className="panel observation"><h3>影響範囲を隔離</h3><p>通常処理が過負荷になっても重要処理Poolは専用容量を使い続けます。共有するSQLの上限自体は消えないため、各プールの合計上限も管理します。</p></section>
  </div>;
}
