import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useEffect, useRef, useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["1 Client", "Gateway", "複数API"] as const,
  metrics: [
    { label: "クライアント呼出", unit: "回", before: control, after: 1 },
    { label: "応答集約", unit: "件", before: 0, after: changed ? control : 0 },
  ],
  observation: "1要求を複数バックエンドへ並列送信し、結果を1つへ集約します。",
});

export function GatewayAggregationDemo() {
  const [failed, setFailed] = useState<number | null>(null);
  const [slow, setSlow] = useState(1);
  const [run, setRun] = useState(0);
  const [phase, setPhase] = useState<"idle" | "running" | "complete">("idle");
  const timer = useRef<number | null>(null);
  useEffect(() => () => { if (timer.current !== null) window.clearTimeout(timer.current); }, []);
  const names = ["Catalog", "Inventory", "Review"];
  const complete = phase === "complete";
  const send = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    setRun(current => current + 1);
    setPhase("running");
    timer.current = window.setTimeout(() => { setPhase("complete"); timer.current = null; }, 1050);
  };
  return <div className="demo aggregation-demo">
    <Card as="section" className="panel specialized-controls">
      <Label>遅いバックエンド<NativeSelect value={slow} onChange={e => setSlow(+e.currentTarget.value)}>{names.map((name, i) => <NativeSelectOption value={i} key={name}>{name}</NativeSelectOption>)}</NativeSelect></Label>
      <Label>部分失敗<NativeSelect value={failed ?? -1} onChange={e => setFailed(+e.currentTarget.value < 0 ? null : +e.currentTarget.value)}>
        <NativeSelectOption value={-1}>なし</NativeSelectOption>{names.map((name, i) => <NativeSelectOption value={i} key={name}>{name}</NativeSelectOption>)}
      </NativeSelect></Label>
      <Button onClick={send}>1要求を送信</Button>
    </Card>
    <div className="aggregation-board">
      <div className="client-request-box"><strong>Client</strong><span>商品詳細を1回要求</span></div>
      <div className="aggregation-gateway"><strong>API Management</strong><span>{phase === "running" ? "応答を集約中" : complete ? "集約完了" : "並列 Fan-out"}</span></div>
      <div className="backend-branches">{names.map((name, i) => <section className={`backend-branch ${failed === i && complete ? "failed" : slow === i && complete ? "slow" : complete ? "success" : ""}`} key={name}>
        <strong>{name}</strong><span>{failed === i && complete ? "503 失敗" : slow === i && complete ? "900 ms" : complete ? "120 ms" : "待機"}</span>
        {phase === "running" && <i key={`${run}-${i}`} className="backend-request-particle" style={{ animationDelay: `${slow === i ? 500 : i * 80}ms` }} />}
      </section>)}</div>
      <div className={`aggregate-result ${failed !== null && complete ? "partial" : complete ? "complete" : ""}`}><strong>集約応答</strong><span>{phase === "idle" ? "未実行" : phase === "running" ? "最遅応答を待つ" : failed !== null ? "2件 + 欠損を示す" : "3件を1レスポンス"}</span></div>
    </div>
    <Card as="section" className="panel observation"><h3>遅い1本が全体を決める</h3><p>並列でもClientの応答は最後に返ったバックエンドまで待つ場合があります。部分失敗では欠損を含む応答、全失敗、既定値のどれにするかを事前に決めます。</p></Card>
  </div>;
}
