import { useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["App Configuration", "変更イベント", "App"] as const,
  metrics: [
    { label: "再デプロイ", unit: "回", before: changed ? 1 : 0, after: 0 },
    { label: "live反映", unit: "件", before: 0, after: changed ? control : 0 },
  ],
  observation: "中央ストアの版付き設定を、稼働中のアプリへ反映します。",
});

type Phase = "current" | "candidate" | "validated" | "active" | "rolled-back";
export function ExternalConfigurationStoreDemo() {
  const [phase, setPhase] = useState<Phase>("current");
  const [activeFeature, setActiveFeature] = useState(false);
  const [candidateFeature, setCandidateFeature] = useState(true);
  const [invalid, setInvalid] = useState(false);
  const candidate = () => { setPhase("candidate"); setCandidateFeature(!activeFeature); };
  const validate = () => setPhase(invalid ? "current" : "validated");
  const activate = () => { if (invalid) { setPhase("current"); return; } setActiveFeature(candidateFeature); setPhase("active"); };
  return <div className="demo external-config-demo">
    <section className="panel specialized-controls">
      <button className="primary" disabled={phase !== "current" && phase !== "rolled-back"} onClick={candidate}>設定v13を作成</button>
      <button disabled={phase !== "candidate"} onClick={validate}>検証・承認</button>
      <button disabled={phase !== "validated"} onClick={activate}>v13を有効化</button>
      <button disabled={phase !== "active"} onClick={() => { setPhase("rolled-back"); setActiveFeature(false); }}>v12へ戻す</button>
      <label className="inline-check"><input type="checkbox" checked={invalid} disabled={phase === "validated" || phase === "active"} onChange={e => setInvalid(e.target.checked)} />候補設定を不正にする</label>
    </section>
    <div className="config-board">
      <section className="config-store panel"><h3>App Configuration</h3><div className={phase === "current" || phase === "rolled-back" ? "config-version active" : "config-version"}><strong>v12</strong><span>{phase === "rolled-back" ? "rollback済み" : "active"}</span></div><div className={`config-version ${phase !== "current" ? "candidate" : ""} ${phase === "active" ? "active" : ""}`}><strong>v13</strong><span>{phase === "current" ? "なし" : phase === "candidate" ? "候補" : phase === "validated" ? "承認" : phase === "active" ? "active" : "superseded"}</span></div></section>
      <i className={phase === "active" || phase === "validated" ? "config-push" : ""}>→ change event</i>
      <section className="running-app panel"><h3>稼働中のApp</h3><span>current v{phase === "active" ? "13" : "12"}</span><strong>{activeFeature ? "新機能 ON" : "新機能 OFF"}</strong><small>{phase === "active" ? "再デプロイなし" : "待機"}</small></section>
      <section className="secret-store panel"><h3>Key Vault</h3><span>secret referenceだけ</span><small>秘密値はApp Configurationへ複製しない</small></section>
    </div>
    <section className="panel observation"><h3>{phase === "candidate" && invalid ? "候補が不正" : phase === "active" ? "設定だけを切替" : phase === "rolled-back" ? "旧版へロールバック" : "版付き設定"}</h3><p>設定本体と秘密情報を分離し、候補の検証と承認を通した版だけを稼働中のAppへ配信します。</p></section>
  </div>;
}
