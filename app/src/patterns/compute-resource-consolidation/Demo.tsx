import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["小さな処理", "共有Host", "Monitor"] as const,
  metrics: [
    { label: "未使用資源", unit: "%", before: 70, after: Math.max(0, 70 - (changed ? control * 7 : 0)) },
    { label: "共有Host", unit: "件", before: control, after: Math.ceil(control / 3) || 1 },
  ],
  observation: "小さな処理を少ない計算単位へまとめ、余剰容量を共有します。",
});

export function ComputeResourceConsolidationDemo() {
  const [jobs, setJobs] = useState(6);
  const [hostDown, setHostDown] = useState(false);
  const group = Math.max(1, Math.ceil(jobs / 3));
  return <div className="demo consolidation-demo">
    <Card as="section" className="panel specialized-controls">
      <Label>小さな処理数<Input type="range" min="1" max="9" value={jobs} onChange={e => setJobs(+e.target.value)} /><strong>{jobs}</strong></Label>
      <Label className="inline-check"><Input type="checkbox" checked={hostDown} onChange={e => setHostDown(e.target.checked)} />共有Hostを停止</Label>
    </Card>
    <div className="comparison">
      <Card as="section" className="panel compute-board"><h3>分離配置</h3><div className="compute-hosts">{Array.from({length: jobs}, (_, i) => <div key={i}><span>Job {i + 1}</span><i /><small>使用 20% / idle 80%</small></div>)}</div></Card>
      <Card as="section" className="panel compute-board"><h3>統合配置</h3><div className="compute-hosts shared">{Array.from({length: group}, (_, i) => <div className={hostDown && i === 0 ? "host-failed" : ""} key={i}><strong>Host {i + 1}</strong><span>{Math.min(3, jobs - i * 3)} jobs / 使用 {Math.min(100, Math.max(0, jobs - i * 3) * 20)}%</span><small>{hostDown && i === 0 ? "同居Jobすべて影響" : "idleを共有"}</small></div>)}</div></Card>
    </div>
    <Card as="section" className="panel observation"><h3>{hostDown ? "障害分離との交換" : "利用率向上"}</h3><p>Host数は減り、未使用CPUは共有されます。一方、1Hostの障害やNoisy Neighborが複数Jobへ同時に影響する点が増えます。</p></Card>
  </div>;
}
