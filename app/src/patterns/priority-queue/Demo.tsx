import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["到着", "優先度別キュー", "ワーカー"] as const,
  metrics: [
    { label: "高優先処理", unit: "件", before: changed ? 1 : 0, after: changed ? control : 0 },
    { label: "低優先待ち", unit: "件", before: changed ? control : 0, after: changed ? Math.max(0, 3 - control % 3) : 0 },
  ],
  observation: "優先度と待ち時間を併用し、緊急作業を先にしつつ低優先度の飢餓を防ぎます。",
});

type Priority = "高" | "中" | "低";
type Queues = Record<Priority, number[]>;
const fresh = (): Queues => ({ 高: [1, 2, 3], 中: [1, 2], 低: [1, 2, 3] });

export function PriorityQueueDemo() {
  const [queues, setQueues] = useState<Queues>(fresh);
  const [rounds, setRounds] = useState(0);
  const [aging, setAging] = useState(true);
  const [last, setLast] = useState<{ priority: Priority; id: number } | null>(null);
  const total = Object.values(queues).reduce((sum, queue) => sum + queue.length, 0);
  const process = () => {
    let priority: Priority = "高";
    if (aging && rounds > 0 && rounds % 3 === 0 && queues.低.length) priority = "低";
    else if (!queues.高.length && queues.中.length) priority = "中";
    else if (!queues.高.length && queues.低.length) priority = "低";
    const id = queues[priority][0];
    if (id === undefined) return;
    setLast({ priority, id });
    setQueues(current => ({ ...current, [priority]: current[priority].slice(1) }));
    setRounds(current => current + 1);
  };
  return <div className="demo priority-demo">
    <Card as="section" className="panel specialized-controls">
      <Label className="inline-check"><Input type="checkbox" checked={aging} onChange={e => setAging(e.currentTarget.checked)} />低優先度も3回ごとに1件処理</Label>
      <div className="button-row">
        <Button disabled={total === 0} type="button" onClick={process}>次を処理</Button>
        <Button variant="outline" type="button" onClick={() => setQueues(current => ({ ...current, 高: [...current.高, (current.高.at(-1) ?? 0) + 1] }))}>高優先度を追加</Button>
        <Button variant="outline" type="button" onClick={() => { setQueues(fresh()); setRounds(0); setLast(null); }}>リセット</Button>
      </div>
    </Card>
    <div className="priority-board">
      <div className="priority-queues">
        {(["高", "中", "低"] as const).map(priority => (
          <section className={`priority-lane priority-${priority}`} key={priority}>
            <h3>{priority}優先度</h3>
            <div className="priority-items">{queues[priority].map(id => <span className={last?.priority === priority && last.id === id ? "dequeued" : ""} key={id}>{priority}{id}</span>)}</div>
            <small>待ち {queues[priority].length} 件</small>
          </section>
        ))}
      </div>
      <div className="priority-selector">
        <strong>選択ポリシー</strong>
        <span>{aging ? "優先度 + Aging" : "厳格な優先度"}</span>
        <i aria-hidden="true">→</i>
        <div className="worker-card working"><span>Worker</span><strong>{last ? `${last.priority}${last.id} を処理` : "待機"}</strong>{last && <i className="worker-request" key={rounds} />}</div>
      </div>
    </div>
    <Card as="section" className="panel observation"><h3>優先キューの落とし穴</h3><p>厳密に高優先度だけを選ぶと低優先度が永久に待つことがあります。Agingをオンにすると、一定回数ごとに低優先度を1件進めます。</p></Card>
  </div>;
}
