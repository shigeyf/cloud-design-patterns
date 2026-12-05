import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["Global DNS", "地域Geode", "replica DB"] as const,
  metrics: [
    { label: "利用可能地域", unit: "件", before: 1, after: changed ? control : 1 },
    { label: "利用不能地域", unit: "件", before: changed ? 1 : 0, after: 0 },
  ],
  observation: "どのユーザーにも完全な地域ノードを提供し、ヘルスに応じて別地域へ振り分けます。",
});

export function GeodeDemo() {
  const [failed, setFailed] = useState(1);
  const [lag, setLag] = useState(2);
  const [run, setRun] = useState(0);
  const regions = ["Japan East", "West Europe", "East US"];
  const target = regions.findIndex((_, i) => i !== failed) || 0;
  return <div className="demo geode-demo">
    <Card as="section" className="panel specialized-controls">
      <Label>停止する地域<NativeSelect value={failed} onChange={e => setFailed(+e.currentTarget.value)}>{regions.map((region, i) => <NativeSelectOption value={i} key={region}>{region}</NativeSelectOption>)}</NativeSelect></Label>
      <Label>複製遅延<Input type="range" min="0" max="8" value={lag} onChange={e => setLag(+e.target.value)} /><strong>{lag} sec</strong></Label>
      <Button onClick={() => setRun(current => current + 1)}>最寄り地域へ要求</Button>
    </Card>
    <div className="global-router"><strong>Traffic Manager</strong><span>health + latency</span>{run > 0 && <i className="geo-route-motion" key={run} />}</div>
    <div className="geode-grid">{regions.map((region, i) => <section className={`geode-card ${failed === i ? "failed" : i === target && run ? "selected" : ""}`} key={region}>
      <h3>{region}</h3><div><strong>App Service</strong><span>{failed === i ? "停止" : "健全"}</span></div><div><strong>Geo replica DB</strong><span>{i === failed ? "離脱" : `lag ${lag}s`}</span></div>
      {i !== failed && <i className="replication-link">⇄</i>}
    </section>)}</div>
    <Card as="section" className="panel observation"><h3>{regions[failed]} 障害</h3><p>Traffic Managerは健全な{regions[target]}へ転送します。Stampは利用者を固定割当しますが、Geodeは同じ操作を複数地域で提供しデータを複製します。</p></Card>
  </div>;
}
