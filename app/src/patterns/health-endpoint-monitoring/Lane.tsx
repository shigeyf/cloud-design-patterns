import { Card } from "@/components/ui/card";
import { HealthScene } from "./HealthScene";
import type { HealthCopy } from "./copy";
import { instanceCount } from "./model";
import type { HealthConfig, Lane as LaneState, ProbeKind } from "./model";

const names = ["A", "B"] as const;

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
      <HealthScene kind={kind} lane={lane} step={step} config={config} text={text} />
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
