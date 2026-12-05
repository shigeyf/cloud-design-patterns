import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["業務コンテナ", "補助コンテナ", "外部機能"] as const,
  metrics: [
    { label: "業務の再デプロイ", unit: "回", before: changed ? 1 : 0, after: 0 },
    { label: "補助機能交換", unit: "回", before: 0, after: changed ? control : 0 },
  ],
  observation: "主アプリと別プロセスの補助機能を同じ配置単位に配置します。",
});

export function SidecarDemo() {
  const [helper, setHelper] = useState(true);
  const [capability, setCapability] = useState<"telemetry" | "state" | "config">("telemetry");
  const [requests, setRequests] = useState(0);
  return <div className="demo sidecar-demo">
    <Card as="section" className="panel specialized-controls">
      <Label>補助機能<NativeSelect value={capability} onChange={e => setCapability(e.currentTarget.value as typeof capability)}>
        <NativeSelectOption value="telemetry">Telemetry</NativeSelectOption><NativeSelectOption value="state">State</NativeSelectOption><NativeSelectOption value="config">Config</NativeSelectOption>
      </NativeSelect></Label>
      <Label className="inline-check"><Input type="checkbox" checked={helper} onChange={e => setHelper(e.target.checked)} />Sidecarを起動</Label>
      <Button onClick={() => setRequests(current => current + 1)}>要求と補助通信</Button>
    </Card>
    <div className="colocated-board">
      <div className="app-boundary"><small>同じContainer Apps配置</small><div className="app-node"><strong>業務アプリ</strong><span>App v3.2</span></div><div className={`helper-node sidecar ${helper ? "healthy" : "down"}`}><strong>Dapr Sidecar</strong><span>{capability === "telemetry" ? "監視" : capability === "state" ? "状態" : "設定"}</span><small>{helper ? "healthy" : "停止中"}</small></div></div>
      {requests > 0 && helper && <i key={requests} className="outbound-motion" />}
      <div className="external-node"><strong>外部依存先</strong><span>{helper ? capability : "補助機能なし"}</span></div>
    </div>
    <dl className="metrics"><div><dt>業務アプリ</dt><dd className="good">変更なし</dd></div><div><dt>Sidecar</dt><dd className={helper ? "good" : "bad"}>{helper ? "更新可能" : "停止"}</dd></div><div><dt>配置の独立性</dt><dd className="wait">別プロセス / 同配置</dd></div></dl>
    <Card as="section" className="panel observation"><h3>{helper ? "補助機能を独立更新" : "補助停止の影響"}</h3><p>{helper ? "業務コンテナを変えずにSidecarのバージョンや補助機能を切り替えます。" : "プロセスは分かれていますが同じ配置単位なので、停止・資源競合・ライフサイクルの影響は確認が必要です。"}</p></Card>
  </div>;
}
