import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["受注", "在庫", "決済"] as const,
  metrics: [
    { label: "完了操作", unit: "件", before: changed ? 2 : 0, after: changed ? Math.min(control, 3) : 0 },
    { label: "補償完了", unit: "件", before: 0, after: changed ? 2 : 0 },
  ],
  observation: "完了済みの操作を逆順に打ち消し、部分成功を整合した状態へ戻します。",
});

type Status = "pending" | "committed" | "failed" | "compensating" | "compensated";
const labels = ["注文を保存", "在庫を確保", "決済"];
export function CompensatingTransactionDemo() {
  const [failAt, setFailAt] = useState(2);
  const [position, setPosition] = useState(0);
  const [compensated, setCompensated] = useState(0);
  const forward = () => setPosition(current => Math.min(current + 1, 3));
  const compensate = () => setCompensated(current => Math.min(current + 1, Math.max(0, failAt)));
  const status = (index: number): Status => {
    if (index >= Math.max(0, failAt - compensated) && index < failAt && compensated > 0) return "compensated";
    if (index > position - 1) return "pending";
    return index === failAt ? "failed" : index < failAt ? "committed" : "pending";
  };
  const hasFailed = position > failAt;
  const remainingCompensation = Math.max(0, failAt - compensated);
  return <div className="demo compensation-demo">
    <Card as="section" className="panel specialized-controls">
      <Label>失敗させる操作<NativeSelect value={failAt} onChange={e => { setFailAt(+e.currentTarget.value); setPosition(0); setCompensated(0); }}>{labels.map((label, i) => <NativeSelectOption value={i} key={label}>{label}</NativeSelectOption>)}</NativeSelect></Label>
      <Button disabled={hasFailed || position >= 3} onClick={forward}>次の操作</Button>
      <Button variant="outline" disabled={!hasFailed || remainingCompensation === 0} onClick={compensate}>逆順に1件補償</Button>
      <Button variant="outline" onClick={() => { setPosition(0); setCompensated(0); }}>リセット</Button>
    </Card>
    <div className="transaction-board">{labels.map((label, index) => <section className={`transaction-step ${status(index)}`} key={label}>
      <span>{index + 1}</span><strong>{label}</strong><small>{status(index) === "committed" ? "完了" : status(index) === "failed" ? "失敗" : status(index) === "compensated" ? "取り消し済み" : "待機"}</small>
      {index < labels.length - 1 && <i aria-hidden="true">→</i>}
    </section>)}</div>
    <div className={`compensation-path ${hasFailed ? "active" : ""}`}>
      <strong>補償方向</strong><span>{labels.slice(0, failAt).reverse().map(label => `${label}を戻す`).join(" → ") || "補償不要"}</span><i>←</i>
    </div>
    <Card as="section" className="panel observation"><h3>{hasFailed ? remainingCompensation ? "失敗後の逆操作" : "補償完了" : "前進中"}</h3><p>{hasFailed ? `${remainingCompensation}件の完了操作が残っています。失敗した操作は成功していないため補償せず、それより前に成功した操作だけを逆順に戻します。` : "各操作はローカルに完了し、次へ進みます。途中の失敗位置を変えて確認できます。"}</p></Card>
  </div>;
}
