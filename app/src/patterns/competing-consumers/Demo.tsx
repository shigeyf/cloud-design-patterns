import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["Service Bus", "並列ワーカー", "SQL"] as const,
  metrics: [
    { label: "処理能力", unit: "件/step", before: changed ? 1 : 0, after: changed ? control : 0 },
    { label: "未処理待ち", unit: "件", before: changed ? 8 : 10, after: changed ? Math.max(0, 10 - control) : 10 },
  ],
  observation: "1件のメッセージは1つのワーカーだけが引き取り、空きワーカーが別メッセージを並列に処理します。",
});

type LaneState = { queue: number; processed: number };
const initial = (backlog: number): LaneState => ({ queue: backlog, processed: 0 });

function WorkerLane({ title, workers, capacity, arrivals, state, lastProcessed }: {
  title: string; workers: number; capacity: number; arrivals: number; state: LaneState; lastProcessed: number;
}) {
  const effective = Math.min(workers, capacity);
  return (
    <Card as="section" className="panel consumer-lane" aria-label={title}>
      <h3>{title}</h3>
      <p className="muted">空きワーカー {effective} / {workers} 件。下流は最大 {capacity} 件/step。</p>
      <div className="consumer-flow">
        <div className="message-queue" aria-label={`待ち ${state.queue} 件`}>
          <strong>共有キュー</strong>
          <span>{state.queue} 件</span>
          <div className="queue-slots">
            {Array.from({ length: 10 }, (_, index) => <i key={index} className={index < state.queue ? "occupied" : ""} />)}
          </div>
        </div>
        <div className="worker-grid" aria-label={`ワーカー ${workers} 件`}>
          {Array.from({ length: workers }, (_, index) => (
            <div className={`worker-card ${index < lastProcessed ? "working" : index >= capacity ? "limited" : ""}`} key={index}>
              <span>Worker {index + 1}</span>
              <strong>{index < lastProcessed ? "処理中" : index >= capacity ? "下流待ち" : "待機"}</strong>
              {index < lastProcessed && <i className="worker-request" />}
            </div>
          ))}
        </div>
        <div className="downstream-capacity">
          <strong>SQL</strong>
          <span>{Math.min(capacity, workers)} 接続枠</span>
        </div>
      </div>
      <dl className="metrics">
        <div><dt>今回処理</dt><dd className="good">{lastProcessed} 件</dd></div>
        <div><dt>累計処理</dt><dd>{state.processed} 件</dd></div>
        <div><dt>未処理</dt><dd className={state.queue > 0 ? "wait" : "good"}>{state.queue} 件</dd></div>
        <div><dt>新規到着</dt><dd>{arrivals} 件/step</dd></div>
      </dl>
    </Card>
  );
}

export function CompetingConsumersDemo() {
  const [workers, setWorkers] = useState(3);
  const [capacity, setCapacity] = useState(2);
  const [arrivals, setArrivals] = useState(2);
  const [backlog, setBacklog] = useState(10);
  const [single, setSingle] = useState(initial(10));
  const [parallel, setParallel] = useState(initial(10));
  const [last, setLast] = useState({ single: 0, parallel: 0 });
  const reset = () => {
    setSingle(initial(backlog)); setParallel(initial(backlog)); setLast({ single: 0, parallel: 0 });
  };
  const advanceLane = (state: LaneState, concurrency: number) => {
    const processed = Math.min(state.queue, concurrency, capacity);
    return { next: { queue: Math.max(0, state.queue - processed) + arrivals, processed: state.processed + processed }, processed };
  };

  return (
    <div className="demo competing-demo">
      <Card as="section" className="panel specialized-controls">
        <Label>並列ワーカー数<Input type="range" min="1" max="6" value={workers} onChange={event => { setWorkers(+event.currentTarget.value); reset(); }} /><strong>{workers}</strong></Label>
        <Label>下流の安全な接続数<Input type="range" min="1" max="6" value={capacity} onChange={event => { setCapacity(+event.currentTarget.value); reset(); }} /><strong>{capacity}</strong></Label>
        <Label>毎回の新規到着<Input type="range" min="0" max="6" value={arrivals} onChange={event => { setArrivals(+event.currentTarget.value); reset(); }} /><strong>{arrivals} 件</strong></Label>
        <Label>開始時の滞留<Input type="range" min="0" max="20" value={backlog} onChange={event => { const next = +event.currentTarget.value; setBacklog(next); setSingle(initial(next)); setParallel(initial(next)); setLast({ single: 0, parallel: 0 }); }} /><strong>{backlog} 件</strong></Label>
        <div className="button-row">
          <Button type="button" onClick={() => {
            const a = advanceLane(single, 1); const b = advanceLane(parallel, workers);
            setSingle(a.next); setParallel(b.next); setLast({ single: a.processed, parallel: b.processed });
          }}>1ステップ処理</Button>
          <Button variant="outline" type="button" onClick={reset}>リセット</Button>
        </div>
      </Card>
      <div className="comparison">
        <WorkerLane title="1ワーカー" workers={1} capacity={capacity} arrivals={arrivals} state={single} lastProcessed={last.single} />
        <WorkerLane title={`${workers} ワーカー`} workers={workers} capacity={capacity} arrivals={arrivals} state={parallel} lastProcessed={last.parallel} />
      </div>
      <Card as="section" className="panel observation">
        <h3>ワーカーを増やせば必ず速くなるわけではありません</h3>
        <p>各メッセージは1人だけが引き取ります。ワーカー数が下流の安全な接続数を超えると、余ったワーカーは処理できず待機します。</p>
      </Card>
    </div>
  );
}
