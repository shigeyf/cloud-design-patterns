import { Card } from "@/components/ui/card";
import { conditionOf } from "./copy";
import type { StampsCopy } from "./copy";
import { SingleDiagram, StampsDiagram } from "./Diagrams";
import { isDeployed } from "./model";
import type { Lane as LaneState, LaneKind, StampsConfig } from "./model";

export function Lane({ kind, lane, step, config, text }: {
  kind: LaneKind;
  lane: LaneState;
  step: number;
  config: StampsConfig;
  text: StampsCopy;
}) {
  const [title, description] = text.lanes[kind];
  const Diagram = kind === "single" ? SingleDiagram : StampsDiagram;
  const tenants = lane.units.reduce((sum, unit) => sum + unit.tenants, 0);
  return (
    <Card as="section" className="panel lane ds-lane" aria-label={title}>
      <h3>{title}</h3>
      <p className="muted">{description}</p>
      <Diagram lane={lane} step={step} config={config} text={text} />
      <ul className="ds-units" role="list">
        {lane.units.map((unit, index) => {
          const name = text.unitName(kind, index);
          return (
            <li key={index}>{isDeployed(unit)
              ? text.unitLine(name, conditionOf(text, unit.status, config.scenario), unit.tenants, config.capacity, unit.joined,
                  unit.status === "failing" ? unit.tenants : 0, Math.max(0, unit.tenants - config.capacity))
              : text.notDeployedLine(name)}</li>
          );
        })}
      </ul>
      <dl className="metrics">
        <div><dt>{text.metrics[0]}</dt><dd>{tenants}</dd></div>
        <div><dt>{text.metrics[1]}</dt><dd className={lane.affected > 0 ? "bad" : "good"}>{lane.affected}</dd></div>
        <div><dt>{text.metrics[2]}</dt><dd className={lane.peak > 0 ? "bad" : "good"}>{lane.peak}</dd></div>
        <div><dt>{text.metrics[3]}</dt><dd className={lane.headroom < 0 ? "bad" : "good"}>{lane.headroom}</dd></div>
      </dl>
      {lane.affectedPerStep.length === 0
        ? <p className="muted">{text.historyNone}</p>
        : <>
            <p className="muted" id={`ds-history-${kind}`}>{text.history}</p>
            <ol className="ds-history" aria-labelledby={`ds-history-${kind}`}>
              {lane.affectedPerStep.map((affected, index) => (
                <li key={index} className={affected > 0 ? "ds-history-bad" : undefined}>
                  <span className="sr-only">{text.historyCell(index + 1, affected)}</span>
                  <small aria-hidden="true">{index + 1}</small>
                  <b aria-hidden="true">{affected}</b>
                </li>
              ))}
            </ol>
          </>}
    </Card>
  );
}
