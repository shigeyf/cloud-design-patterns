import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["Command", "書込みモデル", "読取りモデル"] as const,
  metrics: [
    { label: "投影遅延", unit: "版", before: 0, after: changed ? control : 0 },
    { label: "読取り専用処理", unit: "件", before: 0, after: changed ? 1 : 0 },
  ],
  observation: "書込みの正本と読取り用の投影を分離します。",
});

export function CqrsDemo() {
  const [writeVersion, setWriteVersion] = useState(1);
  const [readVersion, setReadVersion] = useState(1);
  const [delay, setDelay] = useState(2);
  const [busy, setBusy] = useState(0);
  const [queryVersion, setQueryVersion] = useState<number | null>(null);
  const stale = readVersion < writeVersion;
  const command = () => {
    setWriteVersion(current => current + 1);
    if (delay === 0) setReadVersion(writeVersion + 1);
    else setBusy(delay);
  };
  const advance = () => {
    if (busy <= 0) return;
    setBusy(current => {
      const next = current - 1;
      if (next === 0) setReadVersion(writeVersion);
      return next;
    });
  };
  return <div className="demo cqrs-demo">
    <Card as="section" className="panel specialized-controls">
      <Label>投影遅延<Input type="range" min="0" max="5" value={delay} onChange={e => {
        const next = +e.currentTarget.value;
        setDelay(next);
        if (next === 0 && busy > 0) { setReadVersion(writeVersion); setBusy(0); }
      }} /><strong>{delay} step</strong></Label>
      <Button onClick={command}>コマンド: 商品名を更新</Button>
      <Button variant="outline" disabled={busy === 0} onClick={advance}>投影を1step進める</Button>
      <Button variant="outline" onClick={() => { setWriteVersion(1); setReadVersion(1); setBusy(0); }}>リセット</Button>
    </Card>
    <div className="cqrs-board">
      <div className="cqrs-side command-side">
        <h3>Command 側</h3><div className={`model-card write-model ${busy ? "writing" : ""}`}><strong>書込みモデル</strong><span>version {writeVersion}</span><small>更新を正しく完了</small>{busy > 0 && <i className="event-motion" />}</div>
      </div>
      <div className="projection-pipe">
        <strong>イベントで投影</strong><span className={stale ? "wait" : "good"}>{stale && !busy ? "投影実行待ち" : busy ? `${busy} step 残り` : "同期済み"}</span><i className={busy ? "projection-motion" : ""} />
      </div>
      <div className="cqrs-side query-side">
        <h3>Query 側</h3><div className={`model-card read-model ${stale ? "stale" : "fresh"}`}><strong>読取りモデル</strong><span>version {readVersion}</span><small>{stale ? "古いデータを返す可能性" : "最新"}</small></div>
        <Button variant="outline" onClick={() => setQueryVersion(readVersion)}>検索: 商品 v{readVersion}</Button>
        {queryVersion !== null && <small className={queryVersion < writeVersion ? "bad" : "good"}>検索結果: 商品 v{queryVersion}</small>}
      </div>
    </div>
    <Card as="section" className="panel observation"><h3>{stale ? "現在は最終的整合性" : "読取りと書込みが一致"}</h3><p>Command は書込み版 {writeVersion} を保存済み。Query は版 {readVersion} を返します。鮮度を求める場合は遅延の許容SLAを決めます。</p></Card>
  </div>;
}
