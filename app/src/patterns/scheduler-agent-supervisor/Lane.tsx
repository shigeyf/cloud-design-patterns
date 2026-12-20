import { Card } from "@/components/ui/card";
import { FlowParticles } from "../../simulation/FlowParticles";
import type { SupervisorCopy } from "./copy";
import type { Lane as LaneState, LaneKind, SupervisorConfig } from "./model";

const nodeTop = [6, 92, 178] as const;
const nodeHeight = 76;
const centerY = (index: number) => nodeTop[index] + nodeHeight / 2;
const boxHeight = 96;
const supervisorTop = 146;
const supervisorCenter = supervisorTop + boxHeight / 2;
type Point = readonly [number, number];

export function Lane({ kind, lane, step, config, text }: {
  kind: LaneKind;
  lane: LaneState;
  step: number;
  config: SupervisorConfig;
  text: SupervisorCopy;
}) {
  const supervised = kind === "supervised";
  const [title, description] = text.lanes[kind];
  const agentTop = supervised ? 20 : 82;
  const agentCenter = agentTop + boxHeight / 2;
  const active = lane.steps.findIndex(({ status }) => status === "running");
  const agentState = active < 0 ? "idle" : lane.steps[active].agent;
  const toAgent = (index: number): Point[] => [[152, centerY(index)], [200, centerY(index)], [200, agentCenter], [248, agentCenter]];
  const fromSupervisor = (index: number): Point[] => [[248, supervisorCenter], [200, supervisorCenter], [200, centerY(index)], [152, centerY(index)]];
  const deadline = lane.steps.find(({ status, deadline: due }) => status === "running" && due !== null)?.deadline ?? null;
  const done = lane.steps.filter(({ status }) => status === "done").length;
  const nodeClass = (index: number) => {
    const { status, agent } = lane.steps[index];
    if (status === "failed" || (status === "running" && agent === "crashed")) return " sas-failing";
    if (status === "done") return " sas-done";
    if (status === "undone") return " sas-undone";
    return status === "running" ? " sas-running" : "";
  };
  return (
    <Card as="section" className="panel lane sas-lane" aria-label={title}>
      <h3>{title}</h3>
      <p className="muted">{description}</p>
      <svg className="diagram sas-diagram" viewBox="0 0 400 260" aria-hidden="true" data-request-flow={supervised ? "primary" : "baseline"}>
        {lane.steps.map((_, index) => (
          <path key={index} className={`route${index === active ? "" : " sas-route-idle"}`} d={`M150 ${centerY(index)} H200 V${agentCenter} H250`} />
        ))}
        {supervised && <path className="route sas-route-idle" d={`M250 ${supervisorCenter} H200 V${centerY(0)}`} />}
        {lane.steps.map((view, index) => (
          <g key={index}>
            <rect className={`diagram-node${nodeClass(index)}`} x="4" y={nodeTop[index]} width="146" height={nodeHeight} rx="8" />
            <text x="77" y={nodeTop[index] + 23} textAnchor="middle">{`${index + 1}. ${text.steps[index]}`}</text>
            <text className="diagram-caption sas-strong" x="77" y={nodeTop[index] + 44} textAnchor="middle">{text.status[view.status]}</text>
            <text className="diagram-caption" x="77" y={nodeTop[index] + 64} textAnchor="middle">{text.stepMeta(view.attempts, view.deadline)}</text>
          </g>
        ))}
        <rect className={`diagram-node${agentState === "crashed" ? " sas-failing" : agentState === "slow" ? " sas-running" : agentState === "working" ? " sas-done" : ""}`}
          x="250" y={agentTop} width="146" height={boxHeight} rx="8" />
        <text x="323" y={agentTop + 27} textAnchor="middle">{text.agent}</text>
        <text className="diagram-caption" x="323" y={agentTop + 52} textAnchor="middle">{active < 0 ? "—" : text.steps[active]}</text>
        <text className="diagram-caption sas-strong" x="323" y={agentTop + 76} textAnchor="middle">{text.agentStates[agentState]}</text>
        {supervised && (
          <g>
            <rect className="diagram-node sas-supervisor" x="250" y={supervisorTop} width="146" height={boxHeight} rx="8" />
            <text x="323" y={supervisorTop + 27} textAnchor="middle">{text.supervisor.title}</text>
            <text className="diagram-caption" x="323" y={supervisorTop + 52} textAnchor="middle">
              {deadline === null ? text.supervisor.watching : text.supervisor.deadline(deadline)}
            </text>
            <text className="diagram-caption sas-strong" x="323" y={supervisorTop + 76} textAnchor="middle">
              {text.supervisor.retries(lane.retries, config.retries)}
            </text>
          </g>
        )}
        <g key={step}>
          {lane.events.map((event, index) => {
            if (event.kind === "dispatch" || event.kind === "retry") {
              return (
                <g key={index}>
                  {event.kind === "retry" && <FlowParticles count={1} tone="wait" points={fromSupervisor(event.step)} />}
                  <FlowParticles count={1} tone={event.failing ? "bad" : "good"} points={toAgent(event.step)} />
                </g>
              );
            }
            return event.kind === "response" || event.kind === "ignored"
              ? <FlowParticles key={index} count={1} tone={event.kind === "ignored" ? "bad" : "good"} points={[...toAgent(event.step)].reverse()} />
              : null;
          })}
        </g>
      </svg>
      <ul className="sas-steps" role="list">
        <li><b>{text.taskLabel}</b>: {text.taskStates[lane.task]}</li>
        {lane.steps.map((view, index) => (
          <li key={index}>{text.stepLine(text.steps[index], text.status[view.status], view.attempts, view.agent === "idle" ? null : text.agentStates[view.agent])}</li>
        ))}
      </ul>
      <dl className="metrics">
        <div><dt>{text.metrics[0]}</dt><dd className="good">{done}</dd></div>
        <div><dt>{text.metrics[1]}</dt><dd className="wait">{lane.retries}</dd></div>
        <div><dt>{text.metrics[2]}</dt><dd className={lane.charges > 1 ? "bad" : "good"}>{lane.charges}</dd></div>
      </dl>
      {lane.log.length === 0
        ? <p className="muted">{text.logNone}</p>
        : <>
            <p className="muted" id={`sas-log-${kind}`}>{text.log}</p>
            <ol className="sas-log" aria-labelledby={`sas-log-${kind}`}>
              {lane.log.map((entry, index) => (
                <li key={index} className={entry.kind === "giveUp" || entry.kind === "ignored" ? "sas-log-bad" : entry.kind === "retry" ? "sas-log-wait" : undefined}>
                  {text.event(entry, text.steps)}
                </li>
              ))}
            </ol>
          </>}
    </Card>
  );
}
