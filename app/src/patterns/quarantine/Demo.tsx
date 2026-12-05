import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useEffect, useRef, useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["未信頼", "隔離検査", "信頼済み"] as const,
  metrics: [
    { label: "未検査昇格", unit: "件", before: changed ? control : 0, after: 0 },
    { label: "検査後昇格", unit: "件", before: 0, after: changed ? control : 0 },
  ],
  observation: "外部成果物を隔離してスキャンし、合格したものだけを信頼済み領域へ昇格します。",
});

type ArtifactState = "received" | "scanning" | "passed" | "failed" | "expired" | "promoted";
export function QuarantineDemo() {
  const [state, setState] = useState<ArtifactState>("received");
  const [malware, setMalware] = useState(false);
  const [signature, setSignature] = useState(true);
  const scanGeneration = useRef(0);
  const timer = useRef<number | null>(null);
  useEffect(() => () => { if (timer.current !== null) window.clearTimeout(timer.current); }, []);
  const scan = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    const id = ++scanGeneration.current;
    timer.current = window.setTimeout(() => {
      if (id === scanGeneration.current) setState(malware || !signature ? "failed" : "passed");
    }, 400);
  };
  const receive = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    scanGeneration.current += 1;
    setState("received");
  };
  return <div className="demo quarantine-demo">
    <Card as="section" className="panel specialized-controls">
      <Label className="inline-check"><Input type="checkbox" checked={malware} onChange={e => setMalware(e.target.checked)} />検査でマルウェア</Label>
      <Label className="inline-check"><Input type="checkbox" checked={signature} onChange={e => setSignature(e.target.checked)} />署名が有効</Label>
      <Button disabled={state === "scanning"} onClick={() => { setState("scanning"); scan(); }}>隔離領域で検査</Button>
      <Button variant="outline" disabled={state !== "passed"} onClick={() => setState("promoted")}>信頼済みへ昇格</Button>
      <Button variant="outline" onClick={receive}>新しいartifact</Button>
    </Card>
    <div className="quarantine-zones">
      <section className="artifact-zone untrusted"><strong>未信頼受領</strong><div className="artifact-card"><span>image:42</span><small>source: public</small></div></section>
      <i>→</i>
      <section className="artifact-zone quarantine"><strong>Quarantine</strong><div className={`artifact-card ${state}`}><span>{state === "scanning" ? "スキャン中…" : state === "passed" ? "PASS" : state === "failed" ? "FAIL" : "pending"}</span><small>Defender + signature + provenance</small></div></section>
      <i>→</i>
      <section className="artifact-zone trusted"><strong>信頼済みRegistry</strong><div className={`artifact-card ${state === "promoted" ? "promoted" : ""}`}><span>{state === "promoted" ? "image:42 @ sha256" : "昇格待ち"}</span></div></section>
    </div>
    <dl className="metrics"><div><dt>Verdict</dt><dd className={state === "failed" ? "bad" : state === "passed" || state === "promoted" ? "good" : "wait"}>{state}</dd></div><div><dt>出所</dt><dd>{signature ? "verified" : "unverified"}</dd></div><div><dt>再検査期限</dt><dd>24h</dd></div></dl>
    <Card as="section" className="panel observation"><h3>{state === "promoted" ? "条件付き昇格" : state === "failed" ? "昇格拒否" : "隔離中"}</h3><p>{state === "failed" ? "悪性判定または署名不正のため信頼済み領域へは到達しません。" : state === "promoted" ? "スキャン、署名、出所の条件を満たし、レジストリへ昇格しました。" : "検査前のartifactはアプリや本番Registryから直接参照できません。"}</p></Card>
  </div>;
}
