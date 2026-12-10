import { Card } from "@/components/ui/card";
import type { HostingCopy } from "./copy";
import { Diagram } from "./Diagram";
import { appLatency, hitRatio } from "./model";
import type { HostingConfig, HostingState, Path } from "./model";

export function Lane({ path, state, config, text }: {
  path: Path;
  state: HostingState;
  config: HostingConfig;
  text: HostingCopy;
}) {
  const lane = state[path];
  const [title, description] = text.lanes[path];
  const lines = path === "direct" ? text.directLines(lane) : text.offloadedLines({ ...lane, ratio: hitRatio(lane) });
  const staleClass = lane.totalStale > 0 ? "bad" : "good";
  return (
    <Card as="section" className="panel lane sch-lane" aria-label={title}>
      <h3>{title}</h3>
      <p className="muted">{description}</p>
      <Diagram path={path} lane={lane} state={state} ttl={config.ttl} text={text} />
      <ul className="sch-lines" role="list">
        {state.step === 0 ? <li>{text.historyNone}</li> : lines.map(line => <li key={line}>{line}</li>)}
      </ul>
      <dl className="metrics">
        <div><dt>{text.metrics[0]}</dt><dd className={lane.load > 100 ? "bad" : "good"}>{lane.load}%</dd></div>
        <div><dt>{text.metrics[1]}</dt><dd className={lane.staticLatency > appLatency ? "wait" : "good"}>{lane.staticLatency}</dd></div>
        <div><dt>{text.metrics[2]}</dt><dd className={lane.dynamicLatency > appLatency ? "wait" : "good"}>{lane.dynamicLatency}</dd></div>
        <div><dt>{text.metrics[3]}</dt><dd className={staleClass}>{lane.totalStale}</dd></div>
      </dl>
      {lane.staticLatencyPerStep.length === 0
        ? <p className="muted">{text.historyNone}</p>
        : <>
            <p className="muted" id={`sch-history-${path}`}>{text.history}</p>
            <ol className="sch-history" aria-labelledby={`sch-history-${path}`}>
              {lane.staticLatencyPerStep.map((latency, index) => (
                <li key={index} className={latency > appLatency ? "sch-history-slow" : undefined}>
                  <span className="sr-only">{text.historyCell(index + 1, latency)}</span>
                  <small aria-hidden="true">{index + 1}</small>
                  <b aria-hidden="true">{latency}</b>
                </li>
              ))}
            </ol>
          </>}
    </Card>
  );
}
