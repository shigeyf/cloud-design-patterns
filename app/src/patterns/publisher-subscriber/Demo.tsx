import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["発行者", "Topic", "購読者"] as const,
  metrics: [
    { label: "送信したイベント", unit: "件", before: changed ? control : 0, after: changed ? 1 : 0 },
    { label: "独立受信", unit: "件", before: 0, after: changed ? control : 0 },
  ],
  observation: "同じイベントのコピーが各購読へ渡り、1つの購読障害が他の購読を止めません。",
});

export function PublisherSubscriberDemo() {
  const [subscribers, setSubscribers] = useState(3);
  const [failed, setFailed] = useState(2);
  const [event, setEvent] = useState(0);
  const received = Array.from({ length: subscribers }, (_, index) => index !== failed);
  const publish = () => setEvent(current => current + 1);
  return <div className="demo pubsub-demo">
    <Card as="section" className="panel specialized-controls">
      <Label>購読者数<Input type="range" min="2" max="5" value={subscribers} onChange={e => { setSubscribers(+e.currentTarget.value); setEvent(0); setFailed(0); }} /><strong>{subscribers} 件</strong></Label>
      <Label>障害を起こす購読者<NativeSelect value={failed >= subscribers ? -1 : failed} onChange={e => setFailed(+e.currentTarget.value)}>
        <NativeSelectOption value={-1}>なし</NativeSelectOption>{Array.from({ length: subscribers }, (_, i) => <NativeSelectOption value={i} key={i}>購読者 {i + 1}</NativeSelectOption>)}
      </NativeSelect></Label>
      <Button type="button" onClick={publish}>イベント #{event + 1} を発行</Button>
    </Card>
    <div className="comparison">
      <Card as="section" className="panel direct-fanout">
        <h3>直接呼び出し</h3>
        <div className="publisher-box">Publisher</div>
        <div className="fanout-lines">{Array.from({ length: subscribers }, (_, i) => <span className={i === failed && event > 0 ? "failed" : ""} key={i}>直接 → 購読者 {i + 1}</span>)}</div>
        <p className="bad">送信者が {subscribers} 件の宛先と失敗処理を知る</p>
      </Card>
      <Card as="section" className="panel pubsub-fanout">
        <h3>Publisher-Subscriber</h3>
        <div className="fanout-row"><strong className="publisher-box">Publisher</strong><i key={`event-${event}`} className={event ? "publish-motion" : ""} /><strong className="topic-box">Topic #{event}</strong></div>
        <div className="subscriber-list">{received.map((ok, index) => <div key={index} className={event === 0 ? "subscriber pending" : ok ? "subscriber delivered" : "subscriber failed"}>
          <span>購読者 {index + 1}</span><strong>{event === 0 ? "待機" : ok ? `イベント #${event} 受信` : "失敗・他は継続"}</strong>
          {event > 0 && ok && <i key={event} className="subscription-motion" />}
        </div>)}</div>
      </Card>
    </div>
    <Card as="section" className="panel observation"><h3>一対多のコピー</h3><p>Topic は同じイベントを各購読へ配送します。購読者1のキューと購読者2の処理は、Competing Consumers のような1件・1ワーカー争奪ではなく別々です。</p></Card>
  </div>;
}
