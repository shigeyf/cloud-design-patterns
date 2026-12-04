import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useEffect, useRef, useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["DB transaction", "Change Feed", "Service Bus"] as const,
  metrics: [
    { label: "失われたイベント", unit: "件", before: changed ? control : 0, after: 0 },
    { label: "配送試行", unit: "件", before: 0, after: changed ? control : 0 },
  ],
  observation: "業務状態とOutboxイベントを同じDBトランザクションへ原子的に保存します。",
});

type Phase = "idle" | "committed" | "relaying" | "sent" | "crashed" | "delivered" | "duplicate";
export function TransactionalOutboxDemo() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [crashAfterSend, setCrashAfterSend] = useState(true);
  const [attempts, setAttempts] = useState(0);
  const [duplicateCount, setDuplicateCount] = useState(0);
  const timer = useRef<number | null>(null);
  useEffect(() => () => { if (timer.current !== null) window.clearTimeout(timer.current); }, []);
  const begin = () => setPhase("committed");
  const relay = () => { setPhase("relaying"); timer.current = window.setTimeout(() => {
    setAttempts(current => current + 1);
    if (crashAfterSend && attempts === 0) setPhase("crashed");
    else setPhase("sent");
    timer.current = null;
  }, 350); };
  const ack = () => setPhase(attempts > 1 ? "duplicate" : "delivered");
  const retry = () => { setAttempts(current => current + 1); setDuplicateCount(current => current + 1); setPhase("sent"); };
  return <div className="demo outbox-demo">
    <Card as="section" className="panel specialized-controls">
      <Label className="inline-check"><Input type="checkbox" checked={crashAfterSend} onChange={e => setCrashAfterSend(e.target.checked)} />Broker送信後・ACK前に障害</Label>
      <Button disabled={phase !== "idle"} onClick={begin}>注文を保存</Button>
      <Button variant="outline" disabled={phase !== "committed"} onClick={relay}>Change Feedで中継</Button>
      <Button variant="outline" disabled={phase !== "sent"} onClick={ack}>消費完了を記録</Button>
      <Button variant="outline" disabled={phase !== "crashed"} onClick={retry}>Outboxを再試行</Button>
      <Button variant="outline" onClick={() => { if (timer.current !== null) window.clearTimeout(timer.current); timer.current = null; setPhase("idle"); setAttempts(0); setDuplicateCount(0); }}>リセット</Button>
    </Card>
    <div className="outbox-flow">
      <section className={`transaction-boundary ${phase === "idle" ? "" : "committed"}`}>
        <small>1つのDBトランザクション</small>
        <div className="db-record"><strong>Orders</strong><span>{phase === "idle" ? "未保存" : "order #42"}</span></div>
        <div className="outbox-record"><strong>Outbox</strong><span>{phase === "idle" ? "未作成" : phase === "delivered" || phase === "duplicate" ? "送信済み" : "OrderCreated pending"}</span></div>
      </section>
      <i className={phase === "relaying" ? "outbox-motion" : ""}>→ Change Feed</i>
      <section className={`relay-node ${phase === "relaying" ? "active" : phase === "crashed" ? "failed" : ""}`}><strong>Relay</strong><span>{phase === "crashed" ? "送信後に停止" : phase === "relaying" ? "Brokerへ送信" : "待機"}</span></section>
      <i className={phase === "relaying" || phase === "sent" ? "outbox-motion" : ""}>→</i>
      <section className={`broker-event ${phase === "sent" || phase === "duplicate" || phase === "delivered" ? "delivered" : ""}`}><strong>Service Bus</strong><span>{phase === "idle" || phase === "committed" ? "未着" : `配送試行 ${attempts}`}</span><small>event #42</small></section>
    </div>
    <dl className="metrics">
      <div><dt>配送試行</dt><dd>{attempts}</dd></div><div><dt>重複配送</dt><dd className={duplicateCount ? "wait" : ""}>{duplicateCount}</dd></div>
      <div><dt>Outbox状態</dt><dd>{phase === "delivered" || phase === "duplicate" ? "送信済み" : phase === "idle" ? "なし" : "pending"}</dd></div>
      <div><dt>一貫性</dt><dd className="good">{phase === "idle" ? "未開始" : "イベントはDBに残る"}</dd></div>
    </dl>
    <Card as="section" className="panel observation"><h3>{phase === "crashed" ? "状態とイベントは失われない" : phase === "duplicate" ? "少なくとも1回の配送" : phase === "delivered" ? "回収済み" : "トランザクション境界"}</h3><p>{phase === "crashed" ? "Brokerには到着済みでもACKがないためOutboxはpendingのまま。再試行で同じイベントが再送されるため消費側は冪等である必要があります。" : "OrdersとOutboxは一緒にcommitされるため、DB保存成功後にイベントが完全に失われる経路はありません。"}</p></Card>
  </div>;
}
