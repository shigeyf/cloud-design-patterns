import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["テナントキー", "ハッシュ", "シャード"] as const,
  metrics: [
    { label: "単一負荷", unit: "件", before: changed ? control : 1, after: 1 },
    { label: "利用シャード", unit: "件", before: 1, after: changed ? control : 1 },
  ],
  observation: "分割キーで対象のシャードへ要求を振り分けます。",
});

export function ShardingDemo() {
  const [count, setCount] = useState(4);
  const [key, setKey] = useState(42);
  const [loads, setLoads] = useState([5, 4, 3, 2, 0, 0, 0, 0]);
  const [skew, setSkew] = useState(false);
  const target = key % count;
  const resetLoads = (hot: boolean, shardCount = count, selected = target) =>
    setLoads([5, 4, 3, 2, 0, 0, 0, 0].map((value, index) => index === selected && hot ? 16 : index < shardCount ? value : 0));
  const route = () => setLoads(current => current.map((value, index) => index === target ? value + 1 : value));
  return <div className="demo sharding-demo">
    <Card as="section" className="panel specialized-controls">
      <Label>シャード数<Input type="range" min="2" max="8" value={count} onChange={e => {
        const next = +e.currentTarget.value;
        setCount(next); resetLoads(skew, next, key % next);
      }} /><strong>{count}</strong></Label>
      <Label>顧客キー<Input type="number" min="0" max="99" value={key} onChange={e => {
        const next = +e.currentTarget.value; setKey(next); if (skew) resetLoads(true, count, next % count);
      }} /></Label>
      <Label className="inline-check"><Input type="checkbox" checked={skew} onChange={e => {
        const enabled = e.target.checked;
        setSkew(enabled);
        resetLoads(enabled);
      }} />Hot keyを再現</Label>
      <Button onClick={route}>要求をルーティング</Button>
      <Button variant="outline" onClick={() => { setSkew(false); const total = loads.slice(0, count).reduce((sum, value) => sum + value, 0); setLoads(Array.from({length: 8}, (_, index) => index < count ? Math.floor((total + count - index - 1) / count) : 0)); }}>均等化</Button>
    </Card>
    <Card className="shard-router panel"><strong>key % {count}</strong><span>顧客キー {key} → Shard {target}</span><i className="shard-request" /></Card>
    <div className="shard-grid">{loads.slice(0, count).map((load, index) => <Card as="section" className={`shard-card panel ${index === target ? "selected" : ""} ${load >= 12 ? "hot" : ""}`} key={index}>
      <h3>Shard {index}</h3><div className="shard-fill" style={{ "--load": `${Math.min(100, load * 6)}%` } as React.CSSProperties}><span>{load} 件</span></div><small>{load >= 12 ? "HOT" : index === target ? "今回の宛先" : "待機"}</small>
    </Card>)}</div>
    <Card as="section" className="panel observation"><h3>{skew ? "Hot shard" : "キーで直接ルーティング"}</h3><p>各要求は分割キーから1つのシャードへ届きます。シャード間検索は全シャードへ広がるため、分割キーの設計と偏りが重要です。</p></Card>
  </div>;
}
