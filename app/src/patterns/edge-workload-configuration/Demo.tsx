import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["Cloud desired", "IoT Hub", "Edge applied"] as const,
  metrics: [
    { label: "切断中の保留", unit: "件", before: changed ? control : 0, after: 0 },
    { label: "同期完了", unit: "件", before: 0, after: changed ? control : 0 },
  ],
  observation: "クラウドを正本にし、切断中はEdgeのローカル設定で動作を続けます。",
});

export function EdgeWorkloadConfigurationDemo() {
  const [desired, setDesired] = useState(12);
  const [reported, setReported] = useState(12);
  const [online, setOnline] = useState(true);
  const [drift, setDrift] = useState(false);
  const [phase, setPhase] = useState("in sync");
  const publish = () => {
    const next = desired + 1;
    setDesired(next);
    if (online) {
      if (drift) setPhase("partial apply: rollback needed");
      else { setReported(next); setPhase("online: applied"); }
    } else setPhase("offline: desired pending");
  };
  const connect = () => {
    setOnline(true);
    if (drift) { setPhase("rollback required"); setReported(current => current); }
    else { setReported(desired); setPhase("reconciled"); }
  };
  return <div className="demo edge-config-demo">
    <Card as="section" className="panel specialized-controls">
      <Button onClick={publish}>Cloud構成v{desired + 1}を公開</Button>
      <Button variant="outline" onClick={() => { setOnline(false); setPhase("offline: local v" + reported); }}>接続を切断</Button>
      <Button variant="outline" onClick={connect} disabled={online}>再接続・調整</Button>
      <Label className="inline-check"><Input type="checkbox" checked={drift} onChange={e => setDrift(e.target.checked)} />一部更新が失敗</Label>
      <Button variant="outline" disabled={!online || !drift} onClick={() => { setDrift(false); setReported(desired); setPhase("reconciled"); }}>ローカル状態を修復</Button>
    </Card>
    <div className="edge-board">
      <Card as="section" className="cloud-state panel"><h3>Cloud desired</h3><strong>v{desired}</strong><span>Cosmos DB</span></Card>
      <div className={`edge-link ${online ? "online" : "offline"}`}><strong>{online ? "IoT Hub online" : "切断"}</strong><i /></div>
      <Card as="section" className={`edge-state panel ${reported < desired ? "pending" : ""}`}><h3>Edge reported / applied</h3><strong>v{reported}</strong><span>{online ? "sync可能" : "ローカル設定で継続"}</span></Card>
    </div>
    <dl className="metrics"><div><dt>desired</dt><dd>v{desired}</dd></div><div><dt>reported</dt><dd className={reported < desired ? "wait" : "good"}>v{reported}</dd></div><div><dt>接続</dt><dd className={online ? "good" : "bad"}>{online ? "online" : "offline"}</dd></div><div><dt>状態</dt><dd>{phase}</dd></div></dl>
    <Card as="section" className="panel observation"><h3>{online ? reported === desired ? "一致" : "再調整待ち" : "Edgeは停止しない"}</h3><p>接続中ならdesiredとreportedを比較し、接続後に差分を再適用します。部分失敗時はreportedを上げず、ロールバックまたは再適用できます。</p></Card>
  </div>;
}
