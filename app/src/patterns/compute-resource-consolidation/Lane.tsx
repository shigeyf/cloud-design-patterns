import { Card } from "@/components/ui/card";
import type { ConsolidationCopy } from "./copy";
import { Diagram } from "./Diagram";
import { averageUtilization } from "./model";
import type { ConsolidationConfig, Lane as LaneState, Placement } from "./model";

export function Lane({ placement, lane, step, config, text }: {
  placement: Placement;
  lane: LaneState;
  step: number;
  config: ConsolidationConfig;
  text: ConsolidationCopy;
}) {
  const [title, description] = text.lanes[placement];
  const hostLabel = (index: number) => {
    const load = Math.round(100 * lane.hostLoad[placement === "separate" ? index : 0] / config.capacity);
    return `${text.host(placement, index + 1)}, ${text.load(load)}`;
  };
  return (
    <Card as="section" className="panel lane crc-lane" aria-label={title}>
      <h3>{title}</h3>
      <p className="muted">{description}</p>
      <Diagram lane={lane} placement={placement} step={step} config={config} text={text} />
      <ul className="crc-tasks" role="list">
        {lane.tasks.map((task, index) => (
          <li key={index} className={task.served < task.demand ? "crc-task-short" : undefined}>
            {text.taskLine(text.task(index + 1), hostLabel(index), task.demand, task.served, task.spiking)}
          </li>
        ))}
      </ul>
      <dl className="metrics">
        <div><dt>{text.metrics[0]}</dt><dd className={placement === "shared" ? "good" : "wait"}>{lane.hosts}</dd></div>
        <div><dt>{text.metrics[1]}</dt><dd className="good">{averageUtilization(lane)}%</dd></div>
        <div><dt>{text.metrics[2]}</dt><dd className="bad">{lane.unserved}</dd></div>
      </dl>
      {lane.unservedPerStep.length === 0
        ? <p className="muted">{text.historyNone}</p>
        : <>
            <p className="muted" id={`crc-history-${placement}`}>{text.history}</p>
            <ol className="crc-history" aria-labelledby={`crc-history-${placement}`}>
              {lane.unservedPerStep.map((unserved, index) => (
                <li key={index} className={unserved > 0 ? "crc-history-bad" : undefined}>
                  <span className="sr-only">{text.historyCell(index + 1, unserved)}</span>
                  <small aria-hidden="true">{index + 1}</small>
                  <b aria-hidden="true">{unserved}</b>
                </li>
              ))}
            </ol>
          </>}
    </Card>
  );
}
