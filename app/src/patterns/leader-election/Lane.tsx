import { Card } from "@/components/ui/card";
import type { LeaderCopy } from "./copy";
import { baselineKind } from "./copy";
import { LeaderScene } from "./LeaderScene";
import { instanceNames } from "./model";
import type { Lane as LaneState, LaneKind, LeaderConfig, Lease } from "./model";

export function Lane({ kind, lane, lease, step, config, text, reducedMotion }: {
  kind: LaneKind;
  lane: LaneState;
  lease?: Lease;
  step: number;
  config: LeaderConfig;
  text: LeaderCopy;
  reducedMotion: boolean;
}) {
  const [title, description] = kind === "election" ? text.lanes.election : text.lanes.baseline[baselineKind(config.scenario)];
  const names = (indexes: readonly number[], separator: string) => indexes.map(index => instanceNames[index]).join(separator);
  return (
    <Card as="section" className="panel lane le-lane" aria-label={title}>
      <h3>{title}</h3>
      <p className="muted">{description}</p>
      <LeaderScene kind={kind} lane={lane} lease={lease} step={step} text={text} reducedMotion={reducedMotion} />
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
