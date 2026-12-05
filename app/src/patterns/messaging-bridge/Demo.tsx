import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["Event Hubs", "形式変換", "Service Bus"] as const,
  metrics: [
    { label: "そのまま配送", unit: "件", before: changed ? control : 0, after: 0 },
    { label: "変換して配送", unit: "件", before: 0, after: changed ? control : 0 },
  ],
  observation: "形式とプロトコルを橋渡しし、対象側で読めるメッセージへ変換します。",
});

type Mode = "normal" | "conversion-failure" | "duplicate";
export function MessagingBridgeDemo() {
  const [mode, setMode] = useState<Mode>("normal");
  const [count, setCount] = useState(3);
  const [sent, setSent] = useState(0);
  const [lastId, setLastId] = useState<string | null>(null);
  const [outcomes, setOutcomes] = useState({ delivered: 0, duplicate: 0, dead: 0 });
  const send = () => {
    const id = mode === "duplicate" && sent > 0 ? "evt-1" : `evt-${sent + 1}`;
    setSent(current => current + 1);
    setLastId(id);
    setOutcomes(current => mode === "normal"
      ? { ...current, delivered: current.delivered + 1 }
      : mode === "duplicate"
        ? { ...current, duplicate: current.duplicate + 1 }
        : { ...current, dead: current.dead + 1 });
  };
  return <div className="demo bridge-demo">
    <Card as="section" className="panel specialized-controls">
      <Label>送信メッセージ<Input type="range" min="1" max="8" value={count} onChange={e => {
        setCount(+e.currentTarget.value); setSent(0); setLastId(null);
      }} /><strong>{count} 件</strong></Label>
      <Label>ブリッジの状況<NativeSelect value={mode} onChange={e => setMode(e.currentTarget.value as Mode)}>
        <NativeSelectOption value="normal">正常変換</NativeSelectOption><NativeSelectOption value="conversion-failure">変換失敗</NativeSelectOption><NativeSelectOption value="duplicate">重複入力</NativeSelectOption>
      </NativeSelect></Label>
      <Button type="button" disabled={sent >= count} onClick={send}>ブリッジへ送信</Button>
      <Button variant="outline" type="button" onClick={() => { setSent(0); setLastId(null); setOutcomes({ delivered: 0, duplicate: 0, dead: 0 }); }}>リセット</Button>
    </Card>
    <Card className="bridge-flow panel">
      <div className="bridge-broker source"><strong>Event Hubs</strong><span>JSON / protocol A</span><small>{count} 件入力</small></div>
      <i className={sent ? "bridge-motion source-motion" : ""} />
      <div className={`bridge-transform ${mode}`}><strong>Azure Functions</strong><span>変換・外部キー照合</span><small>{mode === "conversion-failure" ? "変換エラー" : mode === "duplicate" ? "既に処理済み" : `出力: ${lastId ?? "—"}`}</small></div>
      <i className={sent && mode === "normal" ? "bridge-motion target-motion" : ""} />
      <div className="bridge-broker target"><strong>Service Bus</strong><span>CloudEvents / protocol B</span><small>{outcomes.delivered} 配送 / {outcomes.duplicate} 重複抑止 / {outcomes.dead} DLQ</small></div>
    </Card>
    <div className="bridge-outcomes">
      <span className={mode === "normal" ? "good" : "muted"}>✓ 正常変換</span>
      <span className={mode === "duplicate" ? "wait" : "muted"}>↺ 重複抑止</span>
      <span className={mode === "conversion-failure" ? "bad" : "muted"}>DLQ 変換失敗</span>
    </div>
    <Card as="section" className="panel observation"><h3>橋渡しの責務</h3><p>入力形式、外部ID、重複、順序、変換失敗をブリッジで一貫して扱います。失敗を次の基盤へサイレントに流しません。</p></Card>
  </div>;
}
