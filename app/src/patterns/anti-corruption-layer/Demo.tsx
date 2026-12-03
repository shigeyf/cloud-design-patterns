import { useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["Domain model", "ACL adapter", "Legacy model"] as const,
  metrics: [
    { label: "侵入した旧項目", unit: "件", before: changed ? control : 0, after: 0 },
    { label: "変換した項目", unit: "件", before: 0, after: changed ? control : 0 },
  ],
  observation: "新旧モデルの意味を翻訳し、旧語彙が新しいドメインモデルへ侵入するのを防ぎます。",
});

type Outcome = "mapped" | "unmapped" | "invalid";
export function AntiCorruptionLayerDemo() {
  const [missing, setMissing] = useState(false);
  const [direction, setDirection] = useState<"inbound" | "outbound">("outbound");
  const [run, setRun] = useState(0);
  const mappings: { field: string; legacy: string; status: Outcome }[] = [
    { field: "customerId", legacy: "CUST_NO", status: "mapped" },
    { field: "amount", legacy: "AMT_CENTS", status: "mapped" },
    { field: "status", legacy: "STATE_CD", status: missing ? "unmapped" : "mapped" },
  ];
  return <div className="demo acl-demo">
    <section className="panel specialized-controls">
      <label>変換方向<select value={direction} onChange={e => setDirection(e.currentTarget.value as typeof direction)}><option value="outbound">新 → 旧</option><option value="inbound">旧 → 新</option></select></label>
      <label className="inline-check"><input type="checkbox" checked={missing} onChange={e => setMissing(e.target.checked)} />状態コードのマッピング欠落</label>
      <button className="primary" onClick={() => setRun(current => current + 1)}>変換を実行</button>
    </section>
    <div className={`acl-board ${direction}`}>
      <div className={direction === "outbound" ? "domain-model" : "legacy-model"}><strong>{direction === "outbound" ? "新しいDomain Model" : "Legacy Contract"}</strong><code>{direction === "outbound" ? "{ customerId, amount, status }" : "{ CUST_NO, AMT_CENTS, STATE_CD }"}</code></div>
      <div className="acl-mappings">{mappings.map((mapping, index) => <div className={`mapping-row ${mapping.status}`} key={mapping.field}>
        <span>{direction === "outbound" ? mapping.field : mapping.legacy}</span><i key={`${run}-${index}`} className={run ? "translation-motion" : ""}>{direction === "outbound" ? "→" : "←"}</i><strong>{direction === "outbound" ? mapping.legacy : mapping.field}</strong><small>{mapping.status === "mapped" ? "変換" : "未定義"}</small>
      </div>)}</div>
      <div className={direction === "outbound" ? "legacy-model" : "domain-model"}><strong>{direction === "outbound" ? "Legacy Contract" : "新しいDomain Model"}</strong><code>{direction === "outbound" ? "{ CUST_NO, AMT_CENTS, STATE_CD }" : "{ customerId, amount, status }"}</code></div>
    </div>
    <section className="panel observation"><h3>{missing ? "変換不能" : "旧語彙を境界外に保つ"}</h3><p>{missing ? "STATE_CD の意味が定義されないため、曖昧な値をDomain Modelへ入れず明示的に拒否します。" : "新しいアプリはDomain Modelだけを扱い、Legacyの名称や型はACL内へ閉じ込めます。"}</p></section>
  </div>;
}
