import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["注文イベント", "セッション", "ワーカー"] as const,
  metrics: [
    { label: "順序を保った件数", unit: "件", before: 0, after: changed ? control : 0 },
    { label: "独立して進んだグループ", unit: "件", before: 1, after: changed ? 3 : 1 },
  ],
  observation: "同じセッションは先頭から処理し、別セッションは同時に進めます。",
});

const fresh = () => ({ A: [1, 2, 3], B: [1, 2, 3], C: [1, 2, 3] });
export function SequentialConvoyDemo() {
  const [sessions, setSessions] = useState(fresh);
  const [slow, setSlow] = useState<"A" | "B" | "C" | null>("B");
  const [workers, setWorkers] = useState(2);
  const [tick, setTick] = useState(0);
  const [processed, setProcessed] = useState<Array<{ session: "A" | "B" | "C"; message: number }>>([]);
  const advance = () => {
    const thisStep: Array<{ session: "A" | "B" | "C"; message: number }> = [];
    const next = { ...sessions };
    let available = workers;
    for (const key of ["A", "B", "C"] as const) {
      if (!available) break;
      if (key === slow && tick === 0) continue;
      if (next[key].length) {
        thisStep.push({ session: key, message: next[key][0] });
        next[key] = next[key].slice(1);
        available -= 1;
      }
    }
    setSessions(next);
    setProcessed(thisStep);
    setTick(current => current + 1);
  };
  return <div className="demo convoy-demo">
    <Card as="section" className="panel specialized-controls">
      <Label>並列ワーカー数<Input type="range" min="1" max="3" value={workers} onChange={e => setWorkers(+e.currentTarget.value)} /><strong>{workers}</strong></Label>
      <Label>遅いセッション<NativeSelect value={slow ?? ""} onChange={e => setSlow((e.currentTarget.value || null) as typeof slow)}>
        <NativeSelectOption value="">なし</NativeSelectOption><NativeSelectOption value="A">Order A</NativeSelectOption><NativeSelectOption value="B">Order B</NativeSelectOption><NativeSelectOption value="C">Order C</NativeSelectOption>
      </NativeSelect></Label>
      <div className="button-row"><Button onClick={advance}>1ステップ処理</Button><Button variant="outline" onClick={() => { setSessions(fresh()); setTick(0); setProcessed([]); }}>リセット</Button></div>
    </Card>
    <div className="convoy-board">
      {(["A", "B", "C"] as const).map((session, laneIndex) => <section className={`convoy-lane convoy-${session} ${slow === session ? "convoy-slow" : ""}`} key={session}>
        <h3>Order {session}</h3>
        <small>同じ Session ID</small>
        <div className="convoy-messages">
          {sessions[session].map((number, index) => <span className={index === 0 ? "head" : ""} key={number}>{session}-{number}</span>)}
          {processed.filter(item => item.session === session).map(item => <span className="processed-message" key={`${item.session}-${item.message}-${tick}`}><i className="worker-request" />{item.session}-{item.message}</span>)}
        </div>
        <div className="convoy-worker"><strong>Worker {Math.min(laneIndex + 1, workers)}</strong><span>{slow === session && tick === 0 ? "遅延中" : sessions[session].length ? "先頭だけ処理" : "完了"}</span></div>
      </section>)}
    </div>
    <Card as="section" className="panel observation"><h3>順序と並列性を同時に保つ</h3><p>Order B が遅れても Order A / C の先頭メッセージは進みます。一方、B-2 は B-1 が完了するまで B列から出せません。</p></Card>
  </div>;
}
