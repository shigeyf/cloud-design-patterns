import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useState } from "react";
import type { ConceptModel } from "../ConceptDemo";

export const model: ConceptModel = (control, changed) => ({
  stages: ["Scheduler", "Agents", "Supervisor"] as const,
  metrics: [
    { label: "割当タスク", unit: "件", before: 0, after: changed ? control : 0 },
    { label: "復旧", unit: "件", before: 0, after: changed ? 1 : 0 },
  ],
  observation: "計画・実行・監視の役割を分け、失敗した作業を状態に基づいて回復します。",
});

type TaskState = "queued" | "assigned" | "running" | "failed" | "retrying" | "completed";
export function SchedulerAgentSupervisorDemo() {
  const [tasks, setTasks] = useState<TaskState[]>(["queued", "queued", "queued"]);
  const [history, setHistory] = useState<string[]>(["Scheduler: 3件を計画"]);
  const [phase, setPhase] = useState<0 | 1 | 2 | 3 | 4>(0);
  const schedule = () => { setTasks(["assigned", "assigned", "assigned"]); setPhase(1); setHistory(current => ["Agentへ3件を割当", ...current].slice(0,6)); };
  const run = () => { setTasks(["running", "failed", "running"]); setPhase(2); setHistory(current => ["Agent 2が失敗・heartbeat停止", ...current].slice(0,6)); };
  const supervise = () => { setTasks(["completed", "retrying", "completed"]); setPhase(3); setHistory(current => ["SupervisorがTask 2を再試行", ...current].slice(0,6)); };
  const complete = () => { setTasks(["completed", "completed", "completed"]); setPhase(4); setHistory(current => ["全Taskの完了をSchedulerへ記録", ...current].slice(0,6)); };
  return <div className="demo scheduler-demo">
    <Card as="section" className="panel specialized-controls">
      <Button onClick={schedule} disabled={phase !== 0}>1. 割り当て</Button><Button variant="outline" onClick={run} disabled={phase !== 1}>2. 実行（1件失敗）</Button><Button variant="outline" onClick={supervise} disabled={phase !== 2}>3. 監視・再試行</Button><Button variant="outline" onClick={complete} disabled={phase !== 3}>4. 完了</Button>
      <Button variant="outline" onClick={() => { setTasks(["queued","queued","queued"]); setPhase(0); setHistory(["Scheduler: 3件を計画"]); }}>リセット</Button>
    </Card>
    <div className="scheduler-roles">
      <section className="scheduler-role"><strong>Scheduler</strong><span>plan / state store</span><small>Durable Functions</small></section>
      <div className="agent-tasks">{tasks.map((task, index) => <section className={`agent-task task-${task}`} key={index}><strong>Task {index + 1}</strong><span>{task}</span><small>{task === "failed" ? "heartbeat欠落" : task === "completed" ? "ACK" : "Agent"}</small></section>)}</div>
      <section className="scheduler-role supervisor"><strong>Supervisor</strong><span>timeout / retry / compensate</span><small>Application Insights</small></section>
    </div>
    <ol className="supervisor-history">{history.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ol>
    <Card as="section" className="panel observation"><h3>失敗状態を保存</h3><p>Agentが停止してもSchedulerの状態は残り、Supervisorがタイムアウトを検知し、再実行可能なら同じ状態から復旧します。</p></Card>
  </div>;
}
