import { Card } from "@/components/ui/card";
import { FlowParticles } from "../../simulation/FlowParticles";
import type { HealthCopy } from "./copy";
import { instanceCount } from "./model";
import type { HealthConfig, Lane as LaneState, ProbeKind } from "./model";

const nodeTop = [6, 132] as const;
const nodeHeight = 92;
const names = ["A", "B"] as const;
const centerY = (index: number) => nodeTop[index] + nodeHeight / 2;

export function Lane({ kind, lane, step, config, text }: {
  kind: ProbeKind;
  lane: LaneState;
  step: number;
  config: HealthConfig;
  text: HealthCopy;
}) {
  const [title, description] = text.lanes[kind];
  const excluded = lane.instances.filter(instance => !instance.inRotation).length;
  return (
    <Card as="section" className="panel lane hem-lane" aria-label={title}>
      <h3>{title}</h3>
      <p className="muted">{description}</p>
      <svg className="diagram hem-diagram" viewBox="0 0 400 230" aria-hidden="true" data-request-flow={kind === "deep" ? "primary" : "baseline"}>
        <path className="route" d="M82 115 H112 M104 109 L112 115 L104 121" />
        {lane.instances.map((instance, index) => (
          <path key={index} className={`route${instance.inRotation ? "" : " hem-route-out"}`}
            d={`M210 115 H230 V${centerY(index)} H250`} />
        ))}
        <rect className="diagram-node" x="4" y="85" width="78" height="60" rx="8" />
        <text x="43" y="121" textAnchor="middle">{text.users}</text>
        <rect className="diagram-node" x="112" y="85" width="98" height="60" rx="8" />
        <text textAnchor="middle">
          <tspan x="161" y="110">{text.balancer[0]}</tspan>
          <tspan x="161" y="132">{text.balancer[1]}</tspan>
        </text>
        {lane.instances.map((instance, index) => {
          const condition = text.conditions[instance.failing ? config.scenario : "healthy"];
          return (
            <g key={index}>
              <rect className={`diagram-node ${instance.failing ? "hem-failing" : "hem-healthy"}${instance.inRotation ? "" : " hem-out"}`}
                x="250" y={nodeTop[index]} width="146" height={nodeHeight} rx="8" />
              <text x="323" y={nodeTop[index] + 24} textAnchor="middle">{text.instance(names[index])}</text>
              <text className="diagram-caption" x="323" y={nodeTop[index] + 46} textAnchor="middle">{condition}</text>
              <text className="diagram-caption" x="323" y={nodeTop[index] + 65} textAnchor="middle">{text.probe(kind, instance.probe)}</text>
              <text className="diagram-caption hem-rotation" x="323" y={nodeTop[index] + 84} textAnchor="middle">
                {text.rotation[instance.inRotation ? 0 : 1]}
              </text>
            </g>
          );
        })}
        <g key={step}>
          {lane.instances.map((instance, index) => instance.routed > 0 && (
            <FlowParticles key={index} count={instance.routed} tone={instance.failing ? "bad" : "good"}
              points={[[84, 115], [166, 115], [226, centerY(index)], [250, centerY(index)]]} />
          ))}
        </g>
      </svg>
      <ul className="hem-instances" role="list">
        {lane.instances.map((instance, index) => (
          <li key={index}>{text.instanceLine(
            text.instance(names[index]), text.conditions[instance.failing ? config.scenario : "healthy"],
            text.probe(kind, instance.probe), instance.failedProbes, config.threshold,
            text.rotation[instance.inRotation ? 0 : 1], instance.routed, instance.errors)}</li>
        ))}
      </ul>
      <dl className="metrics">
        <div><dt>{text.metrics[0]}</dt><dd className="good">{lane.served}</dd></div>
        <div><dt>{text.metrics[1]}</dt><dd className="bad">{lane.errors}</dd></div>
        <div><dt>{text.metrics[2]}</dt><dd className="wait">{excluded} / {instanceCount}</dd></div>
      </dl>
      {lane.errorsPerStep.length === 0
        ? <p className="muted">{text.historyNone}</p>
        : <>
            <p className="muted" id={`hem-history-${kind}`}>{text.history}</p>
            <ol className="hem-history" aria-labelledby={`hem-history-${kind}`}>
              {lane.errorsPerStep.map((errors, index) => (
                <li key={index} className={errors > 0 ? "hem-history-bad" : undefined}>
                  <span className="sr-only">{text.historyCell(index + 1, errors)}</span>
                  <small aria-hidden="true">{index + 1}</small>
                  <b aria-hidden="true">{errors}</b>
                </li>
              ))}
            </ol>
          </>}
    </Card>
  );
}
