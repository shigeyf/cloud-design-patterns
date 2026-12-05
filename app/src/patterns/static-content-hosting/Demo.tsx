import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useEffect, useRef, useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["Client", "CDN edge", "Blob origin"] as const,
  metrics: [
    { label: "App配信", unit: "件", before: changed ? control : 0, after: 0 },
    { label: "Edge配信", unit: "件", before: 0, after: changed ? control : 0 },
  ],
  observation: "静的ファイルをCDN/Storageから配信し、アプリは動的処理へ集中します。",
});

export function StaticContentHostingDemo() {
  const [cached, setCached] = useState(true);
  const [version, setVersion] = useState(1);
  const [result, setResult] = useState<"idle" | "hit" | "miss">("idle");
  const versionRef = useRef(version);
  const timer = useRef<number | null>(null);
  useEffect(() => { versionRef.current = version; }, [version]);
  useEffect(() => () => { if (timer.current !== null) window.clearTimeout(timer.current); }, []);
  const request = () => {
    if (cached) setResult("hit");
    else {
      setResult("miss");
      if (timer.current !== null) window.clearTimeout(timer.current);
      const requestedVersion = version;
      timer.current = window.setTimeout(() => {
        if (versionRef.current === requestedVersion) setCached(true);
        timer.current = null;
      }, 450);
    }
  };
  return <div className="demo static-demo">
    <Card as="section" className="panel specialized-controls">
      <Label className="inline-check"><Input type="checkbox" checked={cached} onChange={e => { setCached(e.target.checked); setResult("idle"); }} />CDNにファイルがある</Label>
      <Button onClick={request}>/app.v{version}.js を要求</Button>
      <Button variant="outline" onClick={() => { if (timer.current !== null) window.clearTimeout(timer.current); timer.current = null; setVersion(current => current + 1); setCached(false); setResult("idle"); }}>新バージョンをデプロイ</Button>
    </Card>
    <div className="static-board">
      <div className="static-client"><strong>Client</strong><span>静的 JS / 画像</span></div>
      <div className={`edge-node ${result === "hit" ? "hit" : ""}`}><strong>Front Door / CDN</strong><span>{cached ? `cache v${version}` : "miss"}</span>{result === "hit" && <i className="edge-hit-motion" />}</div>
      <div className={`origin-node ${result === "miss" ? "active" : ""}`}><strong>Blob Storage</strong><span>origin v{version}</span>{result === "miss" && <i className="origin-miss-motion" />}</div>
      <div className="dynamic-app"><strong>App Service</strong><span>APIだけ処理</span></div>
    </div>
    <dl className="metrics"><div><dt>今回</dt><dd className={result === "hit" ? "good" : result === "miss" ? "wait" : ""}>{result === "idle" ? "未要求" : result === "hit" ? "Edge HIT" : "Origin MISS"}</dd></div><div><dt>Latency</dt><dd>{result === "hit" ? "短い" : result === "miss" ? "origin読取り" : "—"}</dd></div></dl>
    <Card as="section" className="panel observation"><h3>{result === "miss" ? "初回だけoriginへ" : "静的と動的を分離"}</h3><p>{result === "miss" ? "CDNがBlobから取得して保存し、次の同じ版はEdgeから返せます。" : "ファイル名に版番号を含めると、古いCDN内容の無効化を減らしながら更新できます。"}</p></Card>
  </div>;
}
