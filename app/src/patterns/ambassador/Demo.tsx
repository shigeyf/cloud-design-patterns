import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["業務アプリ", "Ambassador", "外部サービス"] as const,
  metrics: [
    { label: "アプリの通信処理", unit: "件", before: changed ? control : 0, after: 1 },
    { label: "代理処理", unit: "件", before: 0, after: changed ? control : 0 },
  ],
  observation: "業務アプリの近くに通信代理を置き、外部通信ポリシーを委任します。",
});

export function AmbassadorDemo() {
  const [proxyDown, setProxyDown] = useState(false);
  const [retries, setRetries] = useState(2);
  const [requests, setRequests] = useState(0);
  const request = () => setRequests(current => current + 1);
  return <div className="demo ambassador-demo">
    <Card as="section" className="panel specialized-controls">
      <Label>代理が行う再試行<Input type="range" min="0" max="4" value={retries} onChange={e => setRetries(+e.target.value)} /><strong>{retries} 回</strong></Label>
      <Label className="inline-check"><Input type="checkbox" checked={proxyDown} onChange={e => setProxyDown(e.target.checked)} />Ambassadorを停止</Label>
      <Button onClick={request}>外部依存先へ要求</Button>
    </Card>
    <div className="colocated-board">
      <div className="app-boundary"><small>同じ配置単位・同じライフサイクル</small><div className="app-node"><strong>業務アプリ</strong><span>ドメイン処理</span></div><div className={`helper-node ambassador ${proxyDown ? "down" : ""}`}><strong>Ambassador</strong><span>{proxyDown ? "停止中" : `retry ${retries} / timeout / TLS / log`}</span></div></div>
      {requests > 0 && !proxyDown && <i key={requests} className="outbound-motion" />}
      <div className={`external-node ${proxyDown ? "blocked" : ""}`}><strong>外部API</strong><span>{proxyDown ? "到達不能" : "通信結果を返す"}</span></div>
    </div>
    <dl className="metrics"><div><dt>送信</dt><dd>{requests}</dd></div><div><dt>アプリの通信コード</dt><dd className="good">{proxyDown ? "影響なし" : "業務APIだけ"}</dd></div><div><dt>追加遅延</dt><dd className="wait">{proxyDown ? "停止" : "1 hop"}</dd></div></dl>
    <Card as="section" className="panel observation"><h3>Sidecarとの違い</h3><p>Ambassadorは特に外部へのネットワーク要求を代理し、通信ポリシーを集中させます。Sidecarは監視や状態など、より広い補助機能を同じ境界に置きます。</p></Card>
  </div>;
}
