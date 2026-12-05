import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["Internet", "Gatekeeper", "Private API"] as const,
  metrics: [
    { label: "内部へ届く不正", unit: "件", before: changed ? control : 0, after: 0 },
    { label: "入口遮断", unit: "件", before: 0, after: changed ? control : 0 },
  ],
  observation: "外部要求を専用境界で検査し、通過した要求だけを非公開Backendへ届けます。",
});

export function GatekeeperDemo() {
  const [payload, setPayload] = useState<"valid" | "sql" | "auth">("valid");
  const [ran, setRan] = useState(false);
  const blocked = payload !== "valid";
  return <div className="demo gatekeeper-demo">
    <Card as="section" className="panel specialized-controls">
      <Label>入力<NativeSelect value={payload} onChange={e => { setPayload(e.currentTarget.value as typeof payload); setRan(false); }}>
        <NativeSelectOption value="valid">有効な要求</NativeSelectOption><NativeSelectOption value="sql">SQLインジェクション</NativeSelectOption><NativeSelectOption value="auth">無効な認証</NativeSelectOption>
      </NativeSelect></Label>
      <Button onClick={() => setRan(true)}>要求を送信</Button>
    </Card>
    <div className="trust-zones">
      <section className="untrusted-zone"><strong>Internet / Untrusted</strong><span>{payload}</span>{ran && <i className={`attack-motion ${blocked ? "blocked" : ""}`} />}</section>
      <section className="gatekeeper-zone"><strong>Gatekeeper Zone</strong><div className={ran && payload === "auth" ? "rule failed" : ran ? "rule passed" : "rule"}><span>Authentication</span><b>{ran && payload === "auth" ? "FAIL" : ran ? "PASS" : "—"}</b></div><div className={ran && payload === "sql" ? "rule failed" : ran && payload === "auth" ? "rule not-run" : ran ? "rule passed" : "rule"}><span>WAF / schema</span><b>{ran && payload === "sql" ? "FAIL" : ran && payload === "auth" ? "NOT RUN" : ran ? "PASS" : "—"}</b></div></section>
      <section className={`private-zone ${ran && blocked ? "blocked" : ""}`}><strong>Private Endpoint</strong><span>App Service</span><small>{ran && blocked ? "到達しない" : ran ? "要求を処理" : "非公開"}</small></section>
    </div>
    <div className="direct-bypass"><i>×</i><span>Internet → App Service の直接経路は存在しない</span></div>
    <Card as="section" className="panel observation"><h3>{ran && blocked ? "入口で遮断" : ran ? "検証済みだけを転送" : "信頼境界"}</h3><p>Gateway Offloadingが共通処理の集中化なら、Gatekeeperはセキュリティ境界を作り、未検証要求と内部Backendを分離します。</p></Card>
  </div>;
}
