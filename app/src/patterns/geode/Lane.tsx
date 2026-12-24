import { Card } from "@/components/ui/card";
import { formatLatency } from "./copy";
import type { GeodeCopy } from "./copy";
import { GeodesDiagram, SingleDiagram } from "./Diagrams";
import type { GeodeConfig, Lane as LaneState, LaneKind } from "./model";

export function Lane({ kind, lane, step, config, text, reducedMotion }: {
  kind: LaneKind;
  lane: LaneState;
  step: number;
  config: GeodeConfig;
  text: GeodeCopy;
  reducedMotion: boolean;
}) {
  const [title, description] = text.lanes[kind];
  const Diagram = kind === "single" ? SingleDiagram : GeodesDiagram;
  const showValue = config.scenario === "writes";
  return (
    <Card as="section" className="panel lane geo-lane" aria-label={title}>
      <h3>{title}</h3>
      <p className="muted">{description}</p>
      <Diagram lane={lane} step={step} config={config} text={text} reducedMotion={reducedMotion} />
      <ul className="geo-lines" role="list">
        {lane.history.length > 0 && lane.users.map((user, index) => (
          <li key={index}>
            {text.userLine(text.regions[index], user.target === null ? null : text.regions[lane.backends[user.target].region], user.latency)}
          </li>
        ))}
        {lane.backends.map((backend, index) => (
          <li key={`backend-${index}`}>
            {text.backendLine(text.regions[backend.region], backend.down ? "down" : "up", backend.requests, showValue ? text.valueNames[backend.value] : null)}
          </li>
        ))}
      </ul>
      <dl className="metrics">
        <div><dt>{text.metrics[0]}</dt><dd className="good">{lane.served}</dd></div>
        <div><dt>{text.metrics[1]}</dt><dd className={lane.failed > 0 ? "bad" : "good"}>{lane.failed}</dd></div>
        <div><dt>{text.metrics[2]}</dt><dd>{formatLatency(lane.latency)}</dd></div>
        <div><dt>{text.metrics[3]}</dt><dd className={lane.outOfSync > 0 ? "wait" : "good"}>{lane.outOfSync}</dd></div>
      </dl>
      {lane.history.length === 0
        ? <p className="muted">{text.historyNone}</p>
        : <>
            <p className="muted" id={`geo-history-${kind}`}>{text.history}</p>
            <ol className="geo-history" aria-labelledby={`geo-history-${kind}`}>
              {lane.history.map((record, index) => (
                <li key={index} className={record.failed > 0 ? "geo-history-bad" : undefined}>
                  <span className="sr-only">{text.historyCell(index + 1, record.latency, record.failed)}</span>
                  <small aria-hidden="true">{index + 1}</small>
                  <b aria-hidden="true">{formatLatency(record.latency)}</b>
                </li>
              ))}
            </ol>
          </>}
    </Card>
  );
}
