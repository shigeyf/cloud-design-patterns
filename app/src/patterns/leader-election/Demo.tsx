import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["候補", "Blob Lease", "主系"] as const,
  metrics: [
    { label: "候補", unit: "件", before: 1, after: control },
    { label: "有効Leader", unit: "件", before: changed ? 2 : 1, after: 1 },
  ],
  observation: "候補が排他的リースを取り、期限切れまでリーダーになります。",
});

export function LeaderElectionDemo() {
  const [nodes, setNodes] = useState(4);
  const [leader, setLeader] = useState(1);
  const [lease, setLease] = useState(5);
  const [token, setToken] = useState(12);
  const [staleWrite, setStaleWrite] = useState(false);
  const [oldLeader, setOldLeader] = useState(0);
  const [oldToken, setOldToken] = useState(11);
  const activeLeader = lease > 0 ? leader : 0;
  const expire = () => { setOldLeader(leader); setOldToken(token); setToken(current => current + 1); setLeader(current => current % nodes + 1); setLease(5); setStaleWrite(false); };
  const tick = () => setLease(current => Math.max(0, current - 1));
  return <div className="demo leader-demo">
    <Card as="section" className="panel specialized-controls">
      <Label>候補ノード<Input type="range" min="2" max="6" value={nodes} onChange={e => { setNodes(+e.target.value); setLeader(1); }} /><strong>{nodes}</strong></Label>
      <Button onClick={tick} disabled={lease === 0}>1秒経過</Button>
      <Button variant="outline" onClick={expire} disabled={lease > 0}>期限切れ後に再選出</Button>
      <Button variant="outline" onClick={() => setStaleWrite(true)}>旧Leaderが書込みを試す</Button>
    </Card>
    <div className="leader-token"><strong>Fencing token #{token}</strong><span>Lease残り {lease}s</span><i style={{ "--remaining": `${lease / 5 * 100}%` } as React.CSSProperties} /></div>
    <div className="leader-nodes">{Array.from({ length: nodes }, (_, i) => i + 1).map(node => <section className={`leader-node ${activeLeader === node ? "leader" : staleWrite && node === oldLeader ? "stale" : ""}`} key={node}>
      <strong>Node {node}</strong><span>{activeLeader === node ? "LEADER" : lease === 0 ? "No valid lease" : "Candidate"}</span><small>{activeLeader === node ? `lease token ${token}` : staleWrite && node === oldLeader ? `old token ${oldToken}` : `token < ${token}`}</small>
    </section>)}</div>
    <div className={`write-result ${staleWrite ? "rejected" : ""}`}>{staleWrite ? `Node ${oldLeader || leader} の旧token ${oldToken} は拒否` : activeLeader ? "有効なLeaderだけが状態を変更" : "全ノードの書込みを停止"}</div>
    <Card as="section" className="panel observation"><h3>{lease === 0 ? "Lease期限切れ" : "1つの主系"}</h3><p>候補数は増えても有効Leaderは1つです。分断時に旧Leaderが戻る場合、fencing tokenで古い書込みを拒否します。</p></Card>
  </div>;
}
