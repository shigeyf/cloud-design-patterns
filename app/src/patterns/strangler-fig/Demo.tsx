import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["Gateway", "移行判定", "新 / 旧"] as const,
  metrics: [
    { label: "新システムへ", unit: "%", before: 0, after: changed ? control * 10 : 0 },
    { label: "Legacy影響", unit: "%", before: 100, after: changed ? 100 - control * 10 : 100 },
  ],
  observation: "ルーティングを機能単位で新システムへ切り替えます。",
});

const initialFeatures = [
  { name: "Catalog", migrated: true, matched: true },
  { name: "Orders", migrated: false, matched: true },
  { name: "Customers", migrated: false, matched: true },
  { name: "Payments", migrated: false, matched: true },
  { name: "Admin", migrated: false, matched: true },
];
export function StranglerFigDemo() {
  const [features, setFeatures] = useState(initialFeatures);
  const [shadow, setShadow] = useState(true);
  const active = features[0];
  const migrated = features.filter(feature => feature.migrated).length;
  const verified = features.filter(feature => feature.migrated && feature.matched).length;
  const ready = shadow && verified === features.length;
  const toggle = (index: number) => setFeatures(current => current.map((feature, i) => i === index ? { ...feature, migrated: !feature.migrated } : feature));
  const validate = (index: number) => setFeatures(current => current.map((feature, i) => i === index ? { ...feature, matched: !feature.matched } : feature));
  return <div className="demo strangler-demo">
    <Card as="section" className="panel specialized-controls"><Label className="inline-check"><Input type="checkbox" checked={shadow} onChange={e => setShadow(e.target.checked)} />新システムへShadow検証</Label></Card>
    <div className="migration-progress"><strong>{migrated} / {features.length} 機能を移行</strong><i><b style={{ width: `${migrated / features.length * 100}%` }} /></i></div>
    <div className="strangler-router"><strong>Front Door</strong><span>機能ごとのルール</span><div className="migration-particles"><i className="to-legacy" /><i className="to-new" /></div></div>
    <div className="migration-features">{features.map((feature, index) => <section className={`feature-route ${feature.migrated ? "new" : "legacy"}`} key={feature.name}>
      <strong>{feature.name}</strong><span className={feature.matched ? "good" : "bad"}>{shadow ? feature.matched ? "Shadow一致" : "差分あり" : "Shadowなし"}</span>
      <Button variant="outline" onClick={() => toggle(index)} disabled={!feature.migrated && shadow && !feature.matched}>{feature.migrated ? "Legacyへ戻す" : "Newへ切替"}</Button>
      <Button variant="outline" onClick={() => validate(index)}>{feature.matched ? "差分を発生" : "一致させる"}</Button>
    </section>)}</div>
    <div className="legacy-new-targets"><div className="legacy-target"><strong>Legacy</strong><span>{features.length - migrated} 機能</span></div><div className="new-target"><strong>New App</strong><span>{migrated} 機能</span></div></div>
    <Card as="section" className="panel observation"><h3>{ready ? "Legacy停止可能" : `${active.name} から段階移行中`}</h3><p>{ready ? "全機能が新システムへ移行し、Shadow結果も一致しました。" : `Newへ ${migrated}/${features.length}、検証済み ${verified}/${features.length}。Shadow差分がある機能や検証を無効にした状態ではLegacyを停止しません。`}</p></Card>
  </div>;
}
