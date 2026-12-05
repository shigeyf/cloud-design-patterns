import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["注文", "在庫", "決済"] as const,
  metrics: [
    { label: "完了ステップ", unit: "件", before: 0, after: changed ? control : 0 },
    { label: "補償対象", unit: "件", before: 0, after: changed ? Math.max(0, control - 1) : 0 },
  ],
  observation: "各ローカルトランザクションを進め、失敗時は状態機械で補償へ移行します。",
});

type SagaState = "pending" | "committed" | "failed" | "pivot" | "retrying" | "compensated";
const services = ["Order", "Inventory", "Payment", "Shipping"];
export function SagaDemo() {
  const [step, setStep] = useState(0);
  const [failAt, setFailAt] = useState(1);
  const [failed, setFailed] = useState(false);
  const [compensate, setCompensate] = useState(false);
  const states = services.map<SagaState>((_, index) => compensate && index < Math.max(0, step) ? "compensated"
    : failed && index === failAt ? "failed"
    : index < step ? index === 2 ? "pivot" : "committed"
    : "pending");
  const advance = () => {
    if (failed) {
      setFailed(false);
      setStep(current => Math.min(services.length, current + 1));
      return;
    }
    if (step === failAt) { setFailed(true); return; }
    setStep(current => Math.min(services.length, current + 1));
  };
  return <div className="demo saga-demo">
    <Card as="section" className="panel specialized-controls">
      <Label>失敗ステップ<NativeSelect value={failAt} onChange={e => { setFailAt(+e.currentTarget.value); setStep(0); setFailed(false); setCompensate(false); }}>{services.map((name, i) => <NativeSelectOption value={i} key={name}>{name}</NativeSelectOption>)}</NativeSelect></Label>
      <Button onClick={advance} disabled={compensate || step === services.length}>{failed ? "再試行" : "次のローカルトランザクション"}</Button>
      <Button variant="outline" onClick={() => { setCompensate(true); }} disabled={!failed || compensate}>補償を開始</Button>
      <Button variant="outline" onClick={() => { setStep(0); setFailed(false); setCompensate(false); }}>リセット</Button>
    </Card>
    <div className="saga-state">STATE: <strong>{compensate ? "Compensating" : failed ? "Failed" : step === services.length ? "Completed" : "Running"}</strong></div>
    <div className="saga-flow">{services.map((service, index) => <section className={`saga-service saga-${states[index]}`} key={service}>
      <span>{index + 1}</span><strong>{service}</strong><small>{states[index] === "compensated" ? "補償済み" : states[index] === "committed" ? "ローカルコミット" : states[index] === "pivot" ? "Pivot: 続行点" : states[index] === "failed" ? "失敗" : "待機"}</small>
      {index < services.length - 1 && <i className={index < step ? "event-flow active" : "event-flow"}>{compensate ? "← 補償" : "→ event"}</i>}
    </section>)}</div>
    <Card as="section" className="panel observation"><h3>{compensate ? "補償進行中" : failed ? "状態機械が失敗を検知" : step === services.length ? "Saga 完了" : "途中の整合性"}</h3><p>{compensate ? "完了済みのローカルトランザクションを後ろから補償します。" : failed ? "失敗を再試行するか、補償へ移行するかを状態に記録します。" : "各サービスは自分のDBへコミット済みです。Sagaが完了するまで全体は最終的整合性の途中状態です。"}</p></Card>
  </div>;
}
