import { useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["要求", "Gateway", "業務"] as const,
  metrics: [
    { label: "サービスの共通処理", unit: "件", before: changed ? control : 0, after: 0 },
    { label: "Gatewayの共通処理", unit: "件", before: 0, after: changed ? control : 0 },
  ],
  observation: "TLS・認証・レート制限をGatewayで一度に処理します。",
});

const checks = ["TLS終端", "認証", "レート制限"];
export function GatewayOffloadingDemo() {
  const [failed, setFailed] = useState<string | null>(null);
  const [run, setRun] = useState(0);
  const failureIndex = failed === null ? checks.length : checks.indexOf(failed);
  return <div className="demo offload-demo">
    <section className="panel specialized-controls">
      <label>Gatewayで失敗させる処理<select value={failed ?? ""} onChange={e => setFailed(e.currentTarget.value || null)}>
        <option value="">なし</option>{checks.map(check => <option key={check}>{check}</option>)}
      </select></label>
      <button className="primary" onClick={() => setRun(current => current + 1)}>要求を送信</button>
    </section>
    <div className="offload-board">
      <section className="responsibility-panel before"><h3>パターンなし</h3><div className="service-responsibility"><strong>Container Apps</strong>{checks.map(check => <span key={check}>{check}</span>)}<small>業務処理も担当</small></div></section>
      <section className="responsibility-panel after"><h3>Gateway Offloading</h3><div className="gateway-checks"><strong>API Management</strong>{checks.map((check, i) => {
        const state = !run ? "" : i < failureIndex ? "check-passed" : i === failureIndex ? "check-failed" : "check-not-run";
        return <span className={state} key={check}>{state === "check-passed" ? "✓" : state === "check-failed" ? "✕" : state === "check-not-run" ? "—" : ""} {check}<small>{i + 1}</small></span>;
      })}</div><i className={run && !failed ? "offload-pass" : ""} /><div className={`business-service ${run && failed ? "blocked" : run ? "reached" : ""}`}><strong>Container Apps</strong><span>{run && failed ? "到達しない" : "業務処理だけ"}</span></div></section>
    </div>
    <section className="panel observation"><h3>{failed && run ? "Gatewayで即時停止" : "共通責務を中央化"}</h3><p>{failed && run ? `${failed}で拒否され、Container Appsへ転送しません。` : "各サービスからTLS・認証・制限コードを外し、Gatewayに一度だけ実装します。Gatewayの可用性と直接アクセス防止は別途必要です。"}</p></section>
  </div>;
}
