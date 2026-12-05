import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["App", "Blob Claim", "Service Bus"] as const,
  metrics: [
    { label: "メッセージ量", unit: "相対", before: changed ? control * 10 : control, after: changed ? 1 : 0 },
    { label: "参照読取り", unit: "件", before: 0, after: changed ? 1 : 0 },
  ],
  observation: "大きな本文はBlobに置き、Service Busには小さな参照だけを送ります。",
});

type Phase = "idle" | "stored" | "published" | "retrieved" | "expired";
export function ClaimCheckDemo() {
  const [payload, setPayload] = useState(512);
  const [phase, setPhase] = useState<Phase>("idle");
  const [expired, setExpired] = useState(false);
  return <div className="demo claim-demo">
    <Card as="section" className="panel specialized-controls">
      <Label>本文サイズ<Input type="range" min="128" max="1024" step="128" value={payload} onChange={e => setPayload(+e.currentTarget.value)} /><strong>{payload} KB</strong></Label>
      <Button type="button" onClick={() => { setExpired(false); setPhase("stored"); }}>Blobへ保存</Button>
      <Button variant="outline" type="button" disabled={phase !== "stored"} onClick={() => setPhase("published")}>小さな参照を発行</Button>
      <Button variant="outline" type="button" disabled={phase !== "published"} onClick={() => setPhase(expired ? "expired" : "retrieved")}>参照から本文を取得</Button>
      <Button variant="outline" type="button" onClick={() => { setExpired(true); if (phase !== "idle") setPhase("expired"); }}>Claimを期限切れにする</Button>
      <Button variant="outline" type="button" onClick={() => { setPhase("idle"); setExpired(false); }}>リセット</Button>
    </Card>
    <div className="comparison">
      <Card as="section" className="panel claim-lane">
        <h3>本文を直接送る</h3>
        <div className="payload-box oversized"><strong>{payload} KB</strong><span>大きな本文</span></div><i className={phase === "stored" ? "claim-motion" : ""} /><div className="service-bus-box">Service Bus 上限を超える</div>
      </Card>
      <Card as="section" className="panel claim-lane">
        <h3>Claim Check</h3>
        <div className={`blob-box ${phase !== "idle" ? "stored" : ""}`}><strong>Blob Storage</strong><span>{payload} KB の本文</span></div>
        <div className={`claim-token ${phase === "expired" ? "expired" : ""}`}><strong>claim://orders/42</strong><span>1 KB 参照</span></div>
        <div className="service-bus-box">Service Bus</div>
        <div className={`consumer-box ${phase === "retrieved" ? "retrieved" : ""}`}><strong>Consumer</strong><span>{phase === "retrieved" ? "本文を再構成" : phase === "expired" ? "参照が無効" : "参照待ち"}</span></div>
        {phase === "published" && !expired && <i className="claim-motion token-motion" />}
      </Card>
    </div>
    <Card as="section" className="panel observation"><h3>現在の状態</h3><p>{phase === "idle" ? "本文はまだ保存していません。" : phase === "stored" ? "Blobへ本文を保存しました。次は小さな参照だけを発行します。" : phase === "published" ? "Service Busには本文ではなく参照だけが流れています。" : phase === "retrieved" ? "Consumerが参照先から本文を読み、再構成しました。" : "参照の期限が切れたため本文を取得できません。"}</p></Card>
  </div>;
}
