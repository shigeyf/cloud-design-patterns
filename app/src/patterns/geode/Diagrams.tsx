import { FlowParticles } from "../../simulation/FlowParticles";
import type { GeodeCopy } from "./copy";
import { regions, requestsPerRegion } from "./model";
import type { Backend, GeodeConfig, Lane } from "./model";

const tops = [4, 66, 128, 190] as const;
const rowHeight = 56;
const center = (index: number) => tops[index] + rowHeight / 2;
const middle = 125;
const userWidth = 106;
const userEdge = userWidth + 2;
const nodeX = 250;
const nodeWidth = 148;

type DiagramProps = { lane: Lane; step: number; config: GeodeConfig; text: GeodeCopy };

function Users({ lane, text }: { lane: Lane; text: GeodeCopy }) {
  const started = lane.history.length > 0;
  return lane.users.map((user, index) => (
    <g key={index}>
      <rect className="diagram-node" x="2" y={tops[index]} width={userWidth} height={rowHeight} rx="8" />
      <text className="geo-title" x="8" y={tops[index] + 18}>{text.regions[index]}</text>
      <text className="diagram-caption" x="8" y={tops[index] + 34}>
        {started ? text.targetText(user.target === null ? null : text.regions[lane.backends[user.target].region]) : "—"}
      </text>
      <text className={`diagram-caption ${!started ? "" : user.latency === null ? "geo-bad" : "geo-strong"}`} x="8" y={tops[index] + 50}>
        {started ? text.latencyText(user.latency) : "—"}
      </text>
    </g>
  ));
}

function backendStatus(backend: Backend) {
  return backend.down ? "down" : "up";
}

function Particles({ lane, step, points }: { lane: Lane; step: number; points: (user: number, target: number | null) => [number, number][] }) {
  return (
    <g key={step}>
      {lane.history.length > 0 && lane.users.map((user, index) => (
        <FlowParticles key={index} count={requestsPerRegion} tone={user.latency === null ? "bad" : "good"} points={points(index, user.target)} />
      ))}
    </g>
  );
}

export function SingleDiagram({ lane, step, config, text }: DiagramProps) {
  const backend = lane.backends[0];
  const status = backendStatus(backend);
  return (
    <svg className="diagram geo-diagram" viewBox="0 0 400 250" aria-hidden="true" data-request-flow="baseline">
      <Users lane={lane} text={text} />
      {tops.map((_, index) => <path key={index} className="route" d={`M${userEdge} ${center(index)} H200 V${middle}`} />)}
      <path className="route" d={`M200 ${middle} H${nodeX} M${nodeX - 8} ${middle - 6} L${nodeX} ${middle} L${nodeX - 8} ${middle + 6}`} />
      <rect className={`diagram-node geo-${status}`} x={nodeX} y="60" width={nodeWidth} height="130" rx="8" />
      <text className="geo-title" x={nodeX + 8} y="86">{text.regions[backend.region]}</text>
      <text className="diagram-caption" x={nodeX + 8} y="108">{text.statuses[status]}</text>
      <text className="diagram-caption" x={nodeX + 8} y="130">{text.requestsText(backend.requests)}</text>
      {config.scenario === "writes" && <text className="diagram-caption geo-strong" x={nodeX + 8} y="152">{text.valueText(text.valueNames[backend.value])}</text>}
      <Particles lane={lane} step={step} points={user => [[userEdge, center(user)], [200, center(user)], [200, middle], [nodeX, middle]]} />
    </svg>
  );
}

export function GeodesDiagram({ lane, step, config, text }: DiagramProps) {
  return (
    <svg className="diagram geo-diagram" viewBox="0 0 400 250" aria-hidden="true" data-request-flow="primary">
      <Users lane={lane} text={text} />
      {tops.map((_, index) => <path key={index} className="route" d={`M${userEdge} ${center(index)} H118 V${middle} H130`} />)}
      <rect className="diagram-node" x="130" y="75" width="76" height="100" rx="8" />
      <text className="geo-title" x="168" y="100" textAnchor="middle">{text.router[0]}</text>
      <text className="diagram-caption" x="168" y="117" textAnchor="middle">{text.router[1]}</text>
      {regions.map((_, index) => {
        const backend = lane.backends[index];
        const status = backend ? backendStatus(backend) : "off";
        return (
          <g key={index}>
            <path className={`route${status === "up" ? "" : " geo-route-off"}`}
              d={`M206 ${middle} H228 V${center(index)} H${nodeX - 8} M${nodeX - 8} ${center(index) - 6} L${nodeX} ${center(index)} L${nodeX - 8} ${center(index) + 6}`} />
            <rect className={`diagram-node geo-${status}`} x={nodeX} y={tops[index]} width={nodeWidth} height={rowHeight} rx="8" />
            <text className="geo-title" x={nodeX + 8} y={tops[index] + 18}>{text.regions[index]}</text>
            <text className="diagram-caption" x={nodeX + 8} y={tops[index] + 34}>{text.statuses[status]}</text>
            {backend && (
              <text className="diagram-caption geo-strong" x={nodeX + 8} y={tops[index] + 50}>
                {config.scenario === "writes" ? text.valueText(text.valueNames[backend.value]) : text.requestsText(backend.requests)}
              </text>
            )}
          </g>
        );
      })}
      <Particles lane={lane} step={step}
        points={(user, target) => target === null
          ? [[userEdge, center(user)], [118, center(user)], [118, middle], [130, middle]]
          : [[userEdge, center(user)], [118, middle], [228, center(target)], [nodeX, center(target)]]} />
    </svg>
  );
}
