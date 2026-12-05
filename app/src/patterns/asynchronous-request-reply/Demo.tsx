import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["API", "作業キュー", "状態 API"] as const,
  metrics: [
    { label: "202まで", unit: "step", before: changed ? control : 0, after: 1 },
    { label: "完了", unit: "件", before: 0, after: changed && control > 0 ? 1 : 0 },
  ],
  observation: "202 は受付であり、処理完了ではありません。状態URLで進捗を照会します。",
});

type Phase = "idle" | "accepted" | "processing" | "succeeded" | "failed";
export function AsynchronousRequestReplyDemo() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [fail, setFail] = useState(false);
  const start = () => setPhase("accepted");
  const next = () => setPhase(current => current === "accepted" ? "processing" : current === "processing" ? (fail ? "failed" : "succeeded") : current);
  const states: Phase[] = ["accepted", "processing", fail ? "failed" : "succeeded"];
  return <div className="demo async-reply-demo">
    <Card as="section" className="panel specialized-controls">
      <Label className="inline-check"><Input type="checkbox" checked={fail} onChange={e => {
        setFail(e.currentTarget.checked);
        setPhase("idle");
      }} />処理を失敗させる</Label>
      <Button type="button" onClick={start} disabled={phase !== "idle"}>POST /jobs</Button>
      <Button variant="outline" type="button" disabled={phase === "idle" || phase === "succeeded" || phase === "failed"} onClick={next}>
        {phase === "accepted" ? "状態URLを照会" : "処理を進める"}
      </Button>
      <Button variant="outline" type="button" onClick={() => setPhase("idle")}>リセット</Button>
    </Card>
    <div className="async-timeline" aria-label="非同期要求の状態遷移">
      {states.map((state, index) => <div key={state} className={`async-state state-${state} ${phase === state || states.indexOf(phase) >= index ? "reached" : ""}`}>
        <span>{index + 1}</span><strong>{state === "accepted" ? "202 Accepted" : state === "processing" ? "Processing" : fail ? "Failed" : "Succeeded"}</strong>
        <small>{state === "accepted" ? "Location: /jobs/42" : state === "processing" ? "202 は終了ではない" : "状態URLの最終結果"}</small>
      </div>)}
    </div>
    <Card className="async-route panel">
      <span className={phase === "idle" ? "" : "reached"}>Client</span><i key={phase} className={`async-request ${phase}`} />
      <span>API Management</span><span>Service Bus</span><span>Container Apps</span>
    </Card>
    <Card as="section" className="panel observation"><h3>{phase === "idle" ? "リクエスト前" : phase === "accepted" ? "受付済み" : phase === "processing" ? "処理中" : phase === "failed" ? "処理失敗" : "処理完了"}</h3>
      <p>{phase === "idle" ? "同期呼び出しではクライアントは処理完了まで接続を待ちます。" : phase === "accepted" ? "Location ヘッダーで状態URLを受け取りました。ワーカーはまだ進行中です。" : phase === "processing" ? "状態を照会すると、処理中が返ります。" : phase === "failed" ? "状態URLから失敗理由を取得できます。" : "状態URLから最終結果を取得できます。"}</p>
    </Card>
  </div>;
}
