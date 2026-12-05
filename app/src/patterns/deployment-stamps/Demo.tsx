import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["利用者群", "Stamp割当", "独立配置"] as const,
  metrics: [
    { label: "障害影響", unit: "%", before: 100, after: changed ? Math.round(100 / Math.max(control, 1)) : 100 },
    { label: "独立Stamp", unit: "件", before: 1, after: changed ? control : 1 },
  ],
  observation: "利用者群ごとに独立した計算・DBの配置へ割り当て、影響範囲を区切ります。",
});

const stampNames = ["A", "B", "C", "D"];
export function DeploymentStampsDemo() {
  const [count, setCount] = useState(3);
  const [failed, setFailed] = useState<number | null>(null);
  const [versions, setVersions] = useState(["v3.2", "v3.2", "v3.1", "v3.1"]);
  const tenantSize = Math.ceil(100 / count);
  return <div className="demo stamps-demo">
    <Card as="section" className="panel specialized-controls">
      <Label>Stamp数<Input type="range" min="1" max="4" value={count} onChange={e => { setCount(+e.target.value); setFailed(null); }} /><strong>{count}</strong></Label>
      <Label>障害Stamp<NativeSelect value={failed ?? -1} onChange={e => setFailed(+e.target.value < 0 ? null : +e.target.value)}><NativeSelectOption value={-1}>なし</NativeSelectOption>{stampNames.slice(0,count).map((name,i)=><NativeSelectOption value={i} key={name}>Stamp {name}</NativeSelectOption>)}</NativeSelect></Label>
      <Button variant="outline" disabled={count < 2} onClick={() => setVersions(current => current.map((version, i) => i === 1 ? "v3.3" : version))}>Stamp Bを次版へ</Button>
    </Card>
    <div className="stamp-assignment"><strong>Front Door</strong><span>tenant hash → assigned stamp</span></div>
    <div className="stamp-grid">{stampNames.slice(0, count).map((name, i) => <section className={`stamp-card ${failed === i ? "failed" : ""}`} key={name}>
      <h3>Stamp {name}</h3><span className="stamp-version">{versions[i]}</span><div><strong>App Service</strong><span>Tenant {i * tenantSize + 1}–{Math.min(100, (i + 1) * tenantSize)}</span></div><div><strong>SQL</strong><span>独立DB</span></div><small>{failed === i ? `影響: 約${Math.round(100 / count)}%` : "traffic受信"}</small>
    </section>)}</div>
    <Card as="section" className="panel observation"><h3>{failed === null ? "割当済み" : `Stamp ${stampNames[failed]} の障害範囲`}</h3><p>{failed === null ? "利用者はTenant識別で1つのStampへ割り当てられます。" : `障害はStamp ${stampNames[failed]} の利用者だけへ影響します。`}</p></Card>
  </div>;
}
