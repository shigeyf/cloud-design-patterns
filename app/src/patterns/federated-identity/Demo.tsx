import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["User", "IdP token", "API validation"] as const,
  metrics: [
    { label: "401 / 403", unit: "件", before: changed ? control : 0, after: 0 },
    { label: "認可された要求", unit: "件", before: 0, after: changed ? 1 : 0 },
  ],
  observation: "外部IdPのトークンを発行者・対象・期限・権限で検証します。",
});

type TokenCase = "valid" | "expired" | "issuer" | "scope";
export function FederatedIdentityDemo() {
  const [tokenCase, setTokenCase] = useState<TokenCase>("valid");
  const [result, setResult] = useState<string | null>(null);
  const check = () => setResult(tokenCase === "valid" ? "200 Authorized" : tokenCase === "scope" ? "403 Forbidden" : "401 Unauthorized");
  const checkState = (name: string) => tokenCase === "valid" || !(name === "exp" && tokenCase === "expired") && !(name === "iss" && tokenCase === "issuer") && !(name === "scope" && tokenCase === "scope");
  return <div className="demo federated-demo">
    <Card as="section" className="panel specialized-controls">
      <Label>トークン<NativeSelect value={tokenCase} onChange={e => { setTokenCase(e.currentTarget.value as TokenCase); setResult(null); }}>
        <NativeSelectOption value="valid">署名・期限・権限が有効</NativeSelectOption><NativeSelectOption value="expired">期限切れ</NativeSelectOption><NativeSelectOption value="issuer">発行者が不一致</NativeSelectOption><NativeSelectOption value="scope">scope不足</NativeSelectOption>
      </NativeSelect></Label>
      <Button onClick={check}>トークンをAPIへ送る</Button>
    </Card>
    <div className="identity-flow">
      <div className="id-node"><strong>User</strong><span>Microsoft sign-in</span></div><i>→</i><div className="id-node idp"><strong>Microsoft Entra ID</strong><span>access tokenを発行</span></div><i>→</i>
      <div className="token-node"><strong>Bearer token</strong><div className={`claim ${checkState("iss") ? "valid" : "invalid"}`}><span>iss</span><small>{checkState("iss") ? "trusted" : "unknown"}</small></div><div className="claim valid"><span>aud</span><small>orders-api</small></div><div className={`claim ${checkState("exp") ? "valid" : "invalid"}`}><span>exp</span><small>{checkState("exp") ? "future" : "expired"}</small></div><div className={`claim ${checkState("scope") ? "valid" : "invalid"}`}><span>scope</span><small>{checkState("scope") ? "orders.read" : "missing"}</small></div></div><i>→</i>
      <div className={`id-node api-node ${result === "200 Authorized" ? "allowed" : result ? "denied" : ""}`}><strong>API Management</strong><span>{result ?? "validate"}</span></div>
    </div>
    <Card as="section" className="panel observation"><h3>{result ?? "認証と認可は別"}</h3><p>401は期限・署名・発行者など認証の失敗、403は有効な主体でも必要なscopeやroleがない認可の失敗です。</p></Card>
  </div>;
}
