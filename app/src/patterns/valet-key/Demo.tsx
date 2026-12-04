import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["App", "短命キー", "Blob Storage"] as const,
  metrics: [
    { label: "App転送", unit: "件", before: changed ? control : 0, after: 0 },
    { label: "直接許可操作", unit: "件", before: 0, after: changed ? 1 : 0 },
  ],
  observation: "限定されたBlobと操作だけを短い期限で直接利用できるキーを渡します。",
});

export function ValetKeyDemo() {
  const [seconds, setSeconds] = useState(30);
  const [issued, setIssued] = useState(false);
  const [operation, setOperation] = useState<"read" | "delete">("read");
  const [run, setRun] = useState(0);
  const [lastResult, setLastResult] = useState<string | null>(null);
  const valid = issued && seconds > 0;
  const allowed = valid && operation === "read";
  const useKey = () => { setRun(current => current + 1); setLastResult(allowed ? "200 report bytes" : seconds === 0 ? "401 expired" : "403 operation not allowed"); };
  return <div className="demo valet-demo">
    <Card as="section" className="panel specialized-controls">
      <Button onClick={() => { setIssued(true); setSeconds(30); setRun(0); setLastResult(null); }}>30秒のRead Keyを発行</Button>
      <Button variant="outline" disabled={!issued} onClick={() => setSeconds(current => Math.max(0, current - 10))}>10秒経過</Button>
      <Label>直接操作<NativeSelect value={operation} onChange={e => setOperation(e.currentTarget.value as typeof operation)}><NativeSelectOption value="read">GET /files/report.pdf</NativeSelectOption><NativeSelectOption value="delete">DELETE /files/report.pdf</NativeSelectOption></NativeSelect></Label>
      <Button variant="outline" disabled={!issued} onClick={useKey}>キーで直接アクセス</Button>
      <Button variant="outline" onClick={() => { setIssued(false); setSeconds(30); setRun(0); setLastResult(null); }}>リセット</Button>
    </Card>
    <div className="valet-board">
      <div className="credential-issuer"><strong>App + Entra ID</strong><span>アクセスを認可しkeyを発行</span></div>
      <div className={`valet-credential ${issued ? seconds > 0 ? "valid" : "expired" : ""}`}><strong>Signed token</strong><span>resource: /files/report.pdf</span><span>scope: read</span><span>expires: {seconds}s</span></div>
      <div className="client-direct"><strong>Client</strong><span>{operation.toUpperCase()}</span><small>Appを経由せずBlobへ</small>{run > 0 && <i className={`valet-motion ${allowed ? "allowed" : "denied"}`} />}</div>
      <div className={`blob-direct ${run && lastResult !== "200 report bytes" ? "denied" : run ? "allowed" : ""}`}><strong>Blob Storage</strong><span>{lastResult ?? "待機"}</span></div>
    </div>
    <Card as="section" className="panel observation"><h3>{!run ? !issued ? "キー未発行" : valid ? "キー発行済み" : "期限切れ" : lastResult === "200 report bytes" ? "限定された直接アクセス" : "アクセス拒否"}</h3><p>{lastResult ? `${lastResult} は送信した時点のキー状態に対する結果です。` : "keyは1つのBlobとread操作に限定されます。"} 期限切れ、パス違い、delete操作はBlob側で拒否され、Appはデータ本文を中継しません。</p></Card>
  </div>;
}
