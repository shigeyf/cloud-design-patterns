import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["Probe", "App", "依存先"] as const,
  metrics: [
    { label: "誤判定", unit: "件", before: changed ? control : 0, after: 0 },
    { label: "正常判定", unit: "件", before: 0, after: changed ? control : 0 },
  ],
  observation: "プロセスの生存と要求を処理できる準備状態を分けます。",
});

export function HealthEndpointMonitoringDemo() {
  const [sql, setSql] = useState(true);
  const [redis, setRedis] = useState(true);
  const [inTraffic, setInTraffic] = useState(true);
  const [probes, setProbes] = useState(0);
  const liveness = true;
  const readiness = sql && redis;
  const probe = () => { setProbes(current => current + 1); setInTraffic(sql && redis); };
  return <div className="demo health-demo">
    <Card as="section" className="panel specialized-controls">
      <Label className="inline-check"><Input type="checkbox" checked={redis} onChange={e => setRedis(e.target.checked)} />Redis正常</Label>
      <Label className="inline-check"><Input type="checkbox" checked={sql} onChange={e => setSql(e.target.checked)} />SQL正常</Label>
      <Button onClick={probe}>Health check</Button>
    </Card>
    <Card className="health-matrix panel">
      <div><strong>App process</strong><span>liveness</span><b className={liveness ? "health-ok" : "health-fail"}>{liveness ? "200" : "503"}</b></div>
      <div><strong>Redis</strong><span>dependency</span><b className={redis ? "health-ok" : "health-fail"}>{redis ? "OK" : "FAIL"}</b></div>
      <div><strong>SQL</strong><span>dependency</span><b className={sql ? "health-ok" : "health-fail"}>{sql ? "OK" : "FAIL"}</b></div>
      <div><strong>Readiness endpoint</strong><span>required dependencies</span><b className={readiness ? "health-ok" : "health-fail"}>{readiness ? "200 Ready" : "503 Not Ready"}</b></div>
    </Card>
    <div className="instance-pool"><strong>Load Balancer</strong><div className={`app-instance ${inTraffic ? "in" : "out"}`}><strong>App 01</strong><span>{inTraffic ? "trafficを受信" : "trafficから除外"}</span></div><div className={`app-instance ${inTraffic ? "in" : "out"}`}><strong>App 02</strong><span>{inTraffic ? "同じ依存先へ到達可能" : "同じ依存先障害で除外"}</span></div></div>
    <dl className="metrics"><div><dt>Probe</dt><dd>{probes}</dd></div><div><dt>Liveness</dt><dd className="good">200</dd></div><div><dt>Readiness</dt><dd className={readiness ? "good" : "bad"}>{readiness ? "200" : "503"}</dd></div></dl>
    <Card as="section" className="panel observation"><h3>{readiness ? "処理できる" : "プロセスは生きているが準備未完"}</h3><p>Livenessだけが200でも依存先障害で要求を処理できません。Readinessが503になるとLoad BalancerはApp 01をトラフィックから外します。</p></Card>
  </div>;
}
