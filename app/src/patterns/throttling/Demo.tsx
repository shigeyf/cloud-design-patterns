import { useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["到着", "安全容量", "SQL"] as const,
  metrics: [
    { label: "処理", unit: "件", before: changed ? control : 0, after: Math.min(changed ? control : 0, 5) },
    { label: "制限", unit: "件", before: 0, after: Math.max(0, (changed ? control : 0) - 5) },
  ],
  observation: "共有の下流容量を超えないよう、過剰分を停止・拒否・縮退します。",
});

export function ThrottlingDemo() {
  const [offered, setOffered] = useState(10);
  const [capacity, setCapacity] = useState(5);
  const [mode, setMode] = useState<"reject" | "degrade">("reject");
  const [running, setRunning] = useState(false);
  const accepted = Math.min(offered, capacity);
  const excess = Math.max(0, offered - capacity);
  return <div className="demo throttle-demo">
    <section className="panel specialized-controls">
      <label>到着量<input type="range" min="1" max="15" value={offered} onChange={e => setOffered(+e.currentTarget.value)} /><strong>{offered} 件</strong></label>
      <label>SQLの安全容量<input type="range" min="1" max="10" value={capacity} onChange={e => setCapacity(+e.currentTarget.value)} /><strong>{capacity} 件/step</strong></label>
      <label>過剰時の動作<select value={mode} onChange={e => setMode(e.currentTarget.value as typeof mode)}>
        <option value="reject">過剰分を拒否</option><option value="degrade">軽量応答へ縮退</option>
      </select></label>
      <button className="primary" type="button" onClick={() => { setRunning(false); requestAnimationFrame(() => setRunning(true)); }}>流量を適用</button>
    </section>
    <div className="comparison">
      <section className="panel capacity-lane">
        <h3>スロットリングなし</h3>
        <CapacityMeter label="SQLへの到着" value={offered} capacity={capacity} danger={offered > capacity} />
        <div className={`downstream-node ${offered > capacity ? "danger" : ""}`}>
          <strong>SQL Database</strong><span>{offered > capacity ? "過負荷・失敗増" : "安全な負荷"}</span>
        </div>
        <p className="bad">{offered > capacity ? `${offered - capacity} 件が過負荷側へ` : "容量内"}</p>
      </section>
      <section className="panel capacity-lane">
        <h3>スロットリングあり</h3>
        <CapacityMeter label="処理対象" value={accepted} capacity={capacity} />
        <div className="throttle-branches">
          <div className="downstream-node healthy"><strong>SQL Database</strong><span>{accepted} 件</span>{running && <i className="throttle-particle" />}</div>
          <div className={mode === "reject" ? "overflow-node bad" : "overflow-node wait"}>
            <strong>{mode === "reject" ? "429 拒否" : "軽量応答"}</strong><span>{excess} 件</span>
          </div>
        </div>
      </section>
    </div>
    <section className="panel observation"><h3>保護するものが違います</h3><p>Rate Limiting は利用者単位の消費契約、Throttling は共有する下流の安全な処理容量を守ります。</p></section>
  </div>;
}

function CapacityMeter({ label, value, capacity, danger = false }: { label: string; value: number; capacity: number; danger?: boolean }) {
  const width = Math.min(100, value / Math.max(capacity, 1) * 100);
  return <div className={`capacity-meter ${danger ? "danger" : ""}`}><div><strong>{label}</strong><span>{value} / {capacity}</span></div><i><b style={{ width: `${width}%` }} /></i><small>ここが安全容量</small></div>;
}
