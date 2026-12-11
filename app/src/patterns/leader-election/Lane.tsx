import { Card } from "@/components/ui/card";
import { FlowParticles } from "../../simulation/FlowParticles";
import type { LeaderCopy } from "./copy";
import { baselineKind } from "./copy";
import { instanceNames } from "./model";
import type { Lane as LaneState, LaneKind, LeaderConfig, Lease } from "./model";

const nodeTop = [6, 92, 178] as const;
const nodeHeight = 76;
const centerY = (index: number) => nodeTop[index] + nodeHeight / 2;
const boxHeight = 96;

export function Lane({ kind, lane, lease, step, config, text }: {
  kind: LaneKind;
  lane: LaneState;
  lease?: Lease;
  step: number;
  config: LeaderConfig;
  text: LeaderCopy;
}) {
  const [title, description] = kind === "election" ? text.lanes.election : text.lanes.baseline[baselineKind(config.scenario)];
  const executors = lane.instances.flatMap((instance, index) => instance.executed ? [index] : []);
  const targetState = executors.length === 0 ? "stopped" : executors.length > 1 ? "duplicate" : "ok";
  const leaseTop = 20;
  const targetTop = kind === "election" ? 146 : 82;
  const targetCenter = targetTop + boxHeight / 2;
  const expired = lease !== undefined && lease.holder !== null && step >= lease.expiresAt;
  const names = (indexes: readonly number[], separator: string) => indexes.map(index => instanceNames[index]).join(separator);
  const tone = (role: string) => role === "stale" || (kind === "baseline" && executors.length > 1) ? "bad" : "good";
  return (
    <Card as="section" className="panel lane le-lane" aria-label={title}>
      <h3>{title}</h3>
      <p className="muted">{description}</p>
      <svg className="diagram le-diagram" viewBox="0 0 400 260" aria-hidden="true" data-request-flow={kind === "election" ? "primary" : "baseline"}>
        {lane.instances.map((instance, index) => (
          <path key={index} className={`route${instance.executed ? "" : " le-route-idle"}`}
            d={`M150 ${centerY(index)} H200 V${targetCenter} H250`} />
        ))}
        {lane.instances.map((instance, index) => (
          <g key={index}>
            <rect className={`diagram-node${instance.health !== "up" ? " le-failing" : instance.role === "stale" ? " le-stale" : instance.executed ? " le-active" : " le-standby"}`}
              x="4" y={nodeTop[index]} width="146" height={nodeHeight} rx="8" />
            <text x="77" y={nodeTop[index] + 23} textAnchor="middle">{text.instance(instanceNames[index])}</text>
            <text className="diagram-caption" x="77" y={nodeTop[index] + 44} textAnchor="middle">{text.health[instance.health]}</text>
            <text className="diagram-caption le-role" x="77" y={nodeTop[index] + 64} textAnchor="middle">{text.roles[instance.role]}</text>
          </g>
        ))}
        {lease && (
          <g>
            <rect className={`diagram-node le-lease${expired ? " le-expired" : ""}`} x="250" y={leaseTop} width="146" height={boxHeight} rx="8" />
            <text x="323" y={leaseTop + 27} textAnchor="middle">{text.lease.title}</text>
            <text className="diagram-caption" x="323" y={leaseTop + 52} textAnchor="middle">
              {lease.holder === null ? text.lease.none : text.lease.holder(instanceNames[lease.holder])}
            </text>
            <text className="diagram-caption" x="323" y={leaseTop + 76} textAnchor="middle">
              {lease.holder === null ? "" : expired ? text.lease.expired : text.lease.expires(lease.expiresAt)}
            </text>
          </g>
        )}
        <rect className={`diagram-node${step > 0 && targetState !== "ok" ? " le-failing" : ""}`} x="250" y={targetTop} width="146" height={boxHeight} rx="8" />
        <text x="323" y={targetTop + 27} textAnchor="middle">{text.target.title}</text>
        <text className="diagram-caption" x="323" y={targetTop + 52} textAnchor="middle">
          {executors.length === 0 ? text.target.none : text.target.by(names(executors, " + "))}
        </text>
        <text className="diagram-caption le-role" x="323" y={targetTop + 76} textAnchor="middle">
          {step > 0 && text.target.states[targetState]}
        </text>
        <g key={step}>
          {executors.map(index => (
            <FlowParticles key={index} count={1} tone={tone(lane.instances[index].role)}
              points={[[152, centerY(index)], [200, centerY(index)], [200, targetCenter], [248, targetCenter]]} />
          ))}
        </g>
      </svg>
      <ul className="le-instances" role="list">
        {lane.instances.map((instance, index) => (
          <li key={index}>{text.instanceLine(text.instance(instanceNames[index]), text.health[instance.health],
            text.roles[instance.role], text.actions[instance.lease], instance.executed)}</li>
        ))}
      </ul>
      <dl className="metrics">
        <div><dt>{text.metrics[0]}</dt><dd className="good">{lane.worked}</dd></div>
        <div><dt>{text.metrics[1]}</dt><dd className="bad">{lane.gaps}</dd></div>
        <div><dt>{text.metrics[2]}</dt><dd className="wait">{lane.duplicates}</dd></div>
      </dl>
      {lane.history.length === 0
        ? <p className="muted">{text.historyNone}</p>
        : <>
            <p className="muted" id={`le-history-${kind}`}>{text.history}</p>
            <ol className="le-history" aria-labelledby={`le-history-${kind}`}>
              {lane.history.map((executed, index) => (
                <li key={index} className={executed.length === 0 ? "le-history-gap" : executed.length > 1 ? "le-history-dup" : undefined}>
                  <span className="sr-only">{text.historyCell(index + 1, executed.length === 0 ? text.historyGap : names(executed, ", "))}</span>
                  <small aria-hidden="true">{index + 1}</small>
                  <b aria-hidden="true">{executed.length === 0 ? "—" : names(executed, "")}</b>
                </li>
              ))}
            </ol>
          </>}
    </Card>
  );
}
