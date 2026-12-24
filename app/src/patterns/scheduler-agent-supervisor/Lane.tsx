import { Card } from "@/components/ui/card";
import { IsometricNode } from "../../simulation/IsometricNode";
import type { SupervisorCopy } from "./copy";
import type { Lane as LaneState, LaneKind, SupervisorConfig } from "./model";

const requestPath = "M132 118 H388";
const responsePath = "M388 142 H132";
const recordPath = "M110 166 L155 245";
const monitorPath = "M240 260 H342";
const recoveryPath = "M349 237 L330 220 H120 L89 170";
const flight = 800;

function Packet({ path, kind, tone, delay = 0 }: {
  path: string;
  kind: string;
  tone: "request" | "response" | "wait" | "bad";
  delay?: number;
}) {
  return (
    <g className={`sas-packet sas-packet-${tone}`} data-event={kind}
      style={{ offsetPath: `path("${path}")`, animationDuration: `${flight}ms`, animationDelay: `${delay}ms` }}>
      <circle r="9" />
      <circle className="sas-packet-glint" cx="-3" cy="-3" r="2.5" />
    </g>
  );
}

export function Lane({ kind, lane, step, config, text }: {
  kind: LaneKind;
  lane: LaneState;
  step: number;
  config: SupervisorConfig;
  text: SupervisorCopy;
}) {
  const supervised = kind === "supervised";
  const [title, description] = text.lanes[kind];
  const active = lane.steps.findIndex(({ status }) => status === "running");
  const agentState = active < 0 ? "idle" : lane.steps[active].agent;
  const deadline = lane.steps.find(({ status, deadline: due }) => status === "running" && due !== null)?.deadline ?? null;
  const done = lane.steps.filter(({ status }) => status === "done").length;
  const hasResponse = lane.events.some(event => event.kind === "response" || event.kind === "ignored");
  return (
    <Card as="section" className="panel lane sas-lane" aria-label={title}>
      <h3>{title}</h3>
      <p className="muted">{description}</p>
      <svg className="diagram sas-diagram" viewBox={supervised ? "0 0 520 340" : "0 0 520 220"} aria-hidden="true" data-request-flow={supervised ? "primary" : "baseline"}>
        <ellipse className="sas-shadow" cx="78" cy="158" rx="57" ry="17" />
        <ellipse className="sas-shadow" cx="442" cy="158" rx="57" ry="17" />
        {supervised && <>
          <ellipse className="sas-shadow" cx="195" cy="276" rx="50" ry="15" />
          <ellipse className="sas-shadow" cx="386" cy="276" rx="50" ry="15" />
        </>}
        <path className="route sas-request-route" d={requestPath} />
        <path className="route sas-response-route" d={responsePath} />
        <path className="sas-arrows" d="M288 112 l8 6 -8 6 M232 136 l-8 6 8 6" />
        {supervised && <>
          <path className="route sas-record-route" d={recordPath} />
          <path className="route sas-monitor-route" d={monitorPath} />
          <path className="route sas-recovery-route" d={recoveryPath} />
        </>}
        <IsometricNode x={78} y={145} kind="gateway" scale={1.2}
          state={lane.task === "cancelled" ? "bad" : lane.task === "completed" ? "good" : undefined} />
        <IsometricNode x={442} y={145} kind="server" scale={1.2}
          state={agentState === "crashed" ? "bad" : agentState === "slow" ? "wait" : agentState === "working" ? "good" : undefined} />
        {supervised && <>
          <IsometricNode x={195} y={270} kind="server" scale={1} />
          <IsometricNode x={386} y={270} kind="caller" scale={1} state={lane.task === "compensating" ? "bad" : undefined} />
        </>}
        <text x="78" y="188" textAnchor="middle">{text.scheduler}</text>
        <text className="diagram-caption" x="78" y="205" textAnchor="middle">{text.taskStates[lane.task]}</text>
        <text x="442" y="188" textAnchor="middle">{text.agent}</text>
        <text className="diagram-caption" x="442" y="205" textAnchor="middle">{text.agentStates[agentState]}</text>
        {supervised && <>
          <text x="195" y="308" textAnchor="middle">{text.store}</text>
          <text className="diagram-caption" x="195" y="326" textAnchor="middle">
            {deadline === null ? text.supervisor.watching : text.supervisor.deadline(deadline)}
          </text>
          <text x="386" y="308" textAnchor="middle">{text.supervisor.title}</text>
          <text className="diagram-caption" x="386" y="326" textAnchor="middle">{text.supervisor.retries(lane.retries, config.retries)}</text>
        </>}
        <g key={step}>
          {supervised && lane.events.some(event => ["dispatch", "retry", "response", "giveUp", "compensate"].includes(event.kind)) &&
            <Packet path={recordPath} kind="record" tone="request" />}
          {supervised && step > 0 && (lane.task === "running" || lane.task === "compensating") &&
            <Packet path={monitorPath} kind="monitor" tone="response" />}
          {lane.events.map((event, index) => {
            if (event.kind === "dispatch" || event.kind === "retry") {
              const delay = event.kind === "retry" || hasResponse ? flight : 0;
              return <g key={index}>
                {event.kind === "retry" && <Packet path={recoveryPath} kind="retry" tone="wait" />}
                <Packet path={requestPath} kind="dispatch" tone="request" delay={delay} />
              </g>;
            }
            if (event.kind === "response" || event.kind === "ignored") {
              return <Packet key={index} path={responsePath} kind={event.kind}
                tone={event.kind === "ignored" ? "bad" : "response"} />;
            }
            if (event.kind === "giveUp") {
              return <Packet key={index} path={recoveryPath} kind="giveUp" tone="bad" />;
            }
            if (supervised && event.kind === "compensate") {
              return <Packet key={index} path={recordPath} kind="compensate" tone="wait" />;
            }
            return null;
          })}
        </g>
      </svg>
      <div className="sas-mobile-key">
        <span><b>{text.scheduler}</b>: {text.taskStates[lane.task]}</span>
        <span><b>{text.agent}</b>: {text.agentStates[agentState]}</span>
        {supervised && <>
          <span><b>{text.store}</b>: {deadline === null ? text.supervisor.watching : text.supervisor.deadline(deadline)}</span>
          <span><b>{text.supervisor.title}</b>: {text.supervisor.retries(lane.retries, config.retries)}</span>
        </>}
      </div>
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
