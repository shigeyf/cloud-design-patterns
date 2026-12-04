import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["Command", "イベントログ", "状態投影"] as const,
  metrics: [
    { label: "イベント再生", unit: "件", before: 0, after: changed ? control : 0 },
    { label: "復元状態", unit: "回", before: 0, after: changed ? 1 : 0 },
  ],
  observation: "状態を上書きせず、変更イベントから必要な時点を再構築します。",
});

type Event = { sequence: number; type: string; value: number; version: number };
const first: Event[] = [{ sequence: 1, type: "OrderCreated", value: 1000, version: 1 }];
export function EventSourcingDemo() {
  const [events, setEvents] = useState<Event[]>(first);
  const [replay, setReplay] = useState(1);
  const [duplicate, setDuplicate] = useState(false);
  const projected = events.slice(0, replay).reduce((value, event) => event.type === "Paid" ? value - event.value : event.type === "ItemAdded" ? value + event.value : value, 1000);
  const append = (type: string, value: number) => setEvents(current => {
    const duplicateTail = current.length > 1 && current.at(-1)?.type === type && current.at(-1)?.value === value;
    if (duplicate && duplicateTail) return current;
    return [...current, { sequence: current.length + 1, type, value, version: duplicate ? 1 : 2 }];
  });
  return <div className="demo event-source-demo">
    <Card as="section" className="panel specialized-controls">
      <Button onClick={() => append("ItemAdded", 500)}>ItemAdded +¥500</Button>
      <Button variant="outline" onClick={() => append("Paid", 300)}>Paid -¥300</Button>
      <Label className="inline-check"><Input type="checkbox" checked={duplicate} onChange={e => setDuplicate(e.target.checked)} />重複イベントを無視</Label>
      <Button variant="outline" onClick={() => { setEvents(first); setReplay(1); }}>リセット</Button>
    </Card>
    <div className="event-source-board">
      <Card as="section" className="event-log panel"><h3>Append-only Log</h3><div className="event-blocks">
        {events.map((event, index) => <Button variant="outline" className={index < replay ? "event-applied" : ""} type="button" key={event.sequence}
          onClick={() => setReplay(event.sequence)}><span>#{event.sequence}</span><strong>{event.type}</strong><small>v{event.version}</small><em>{event.type === "Paid" ? `-${event.value}` : `+${event.value}`}</em></Button>)}
      </div></Card>
      <div className="replay-cursor"><Label htmlFor="replay-cursor">Replay cursor</Label><span>{replay} / {events.length}</span><Input id="replay-cursor" type="range" min="1" max={events.length} value={replay} onChange={e => setReplay(+e.currentTarget.value)} /></div>
      <Card as="section" className={`projection-card panel ${replay < events.length ? "historical" : ""}`}><h3>復元された状態</h3><strong>¥{projected.toLocaleString()}</strong><span>sequence {replay} 時点</span><small>{replay < events.length ? "過去の状態" : "現在状態"}</small></Card>
    </div>
    <Card as="section" className="panel observation"><h3>状態は履歴から導出</h3><p>イベント1〜{replay}を順番に再生して現在の表示を作っています。ログを書き換えず、スナップショットや投影を再構築できます。</p></Card>
  </div>;
}
