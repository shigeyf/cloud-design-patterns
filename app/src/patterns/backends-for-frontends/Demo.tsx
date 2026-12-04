import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["Web / Mobile", "専用BFF", "共有サービス"] as const,
  metrics: [
    { label: "汎用契約の例外", unit: "件", before: changed ? control : 0, after: 0 },
    { label: "専用整形", unit: "件", before: 0, after: changed ? 2 : 0 },
  ],
  observation: "表示・通信に必要な部分だけをクライアント別BFFに分けます。",
});

export function BackendsForFrontendsDemo() {
  const [client, setClient] = useState<"web" | "mobile">("web");
  const [run, setRun] = useState(0);
  const select = (next: typeof client) => { setClient(next); setRun(current => current + 1); };
  return <div className="demo bff-demo">
    <Card as="section" className="panel specialized-controls">
      <Button variant={client === "web" ? "default" : "outline"} aria-pressed={client === "web"} onClick={() => select("web")}>Webで要求</Button>
      <Button variant={client === "mobile" ? "default" : "outline"} aria-pressed={client === "mobile"} onClick={() => select("mobile")}>Mobileで要求</Button>
    </Card>
    <div className="bff-board">
      <div className={`client-card web ${client === "web" ? "active" : ""}`}><strong>Web</strong><span>詳細表示</span></div>
      <div className={`client-card mobile ${client === "mobile" ? "active" : ""}`}><strong>Mobile</strong><span>低帯域・要約</span></div>
      <div className={`bff-card web ${client === "web" ? "active" : ""}`}><strong>Web BFF</strong><span>3サービスを集約</span></div>
      <div className={`bff-card mobile ${client === "mobile" ? "active" : ""}`}><strong>Mobile BFF</strong><span>必要項目だけ</span></div>
      <div className="shared-services"><span>Customer</span><span>Orders</span><span>Inventory</span><small>業務ロジックは共有</small>{run > 0 && <i key={run} className={`bff-motion ${client}`} />}</div>
      <div className={`response-shape ${client}`}><strong>{client === "web" ? "Web response" : "Mobile response"}</strong><span>{client === "web" ? "{ items, history, detail }" : "{ id, total, status }"}</span></div>
    </div>
    <Card as="section" className="panel observation"><h3>{client === "web" ? "Web向け契約" : "Mobile向け契約"}</h3><p>共有する業務ロジックは下流サービスのまま、クライアント固有の項目選択・粒度・通信回数だけをBFFで変えます。</p></Card>
  </div>;
}
