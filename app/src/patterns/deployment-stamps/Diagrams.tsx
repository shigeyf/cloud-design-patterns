import { FlowParticles } from "../../simulation/FlowParticles";
import { conditionOf } from "./copy";
import type { StampsCopy } from "./copy";
import { isDeployed } from "./model";
import type { Lane, StampsConfig, UnitStatus } from "./model";

const stampTops = [2, 59, 116, 173] as const;
const stampHeight = 54;
const nodeX = 250;
const nodeWidth = 146;
const stampCenter = (index: number) => stampTops[index] + stampHeight / 2;
const dotPitch = 13;
const dotsPerRow = 10;

function Tenants({ x, y, count, limit, status }: { x: number; y: number; count: number; limit: number; status: UnitStatus }) {
  return Array.from({ length: count }, (_, index) => (
    <rect key={index} width="10" height="10" rx="2"
      className={`ds-tenant${status === "failing" ? " ds-hit" : ""}${index >= limit ? " ds-over" : ""}`}
      x={x + (index % dotsPerRow) * dotPitch} y={y + Math.floor(index / dotsPerRow) * dotPitch} />
  ));
}

function nodeClass(status: UnitStatus) {
  return `diagram-node ds-${status}`;
}

export function SingleDiagram({ lane, step, config, text }: { lane: Lane; step: number; config: StampsConfig; text: StampsCopy }) {
  const unit = lane.units[0];
  const over = Math.max(0, unit.tenants - config.capacity);
  const tone = unit.status === "failing" ? "bad" : over > 0 ? "wait" : "good";
  return (
    <svg className="diagram ds-diagram" viewBox="0 0 400 230" aria-hidden="true" data-request-flow="baseline">
      <path className="route" d="M82 115 H250 M242 109 L250 115 L242 121" />
      <rect className="diagram-node" x="4" y="85" width="78" height="60" rx="8" />
      <text className="ds-title" x="43" y="121" textAnchor="middle">{text.tenants}</text>
      <rect className={nodeClass(unit.status)} x={nodeX} y="40" width={nodeWidth} height="150" rx="8" />
      <text className="ds-title" x="323" y="65" textAnchor="middle">{text.unitName("single", 0)}</text>
      <text className="diagram-caption" x="323" y="87" textAnchor="middle">{unit.tenants} / {config.capacity}</text>
      <text className="diagram-caption" x="323" y="107" textAnchor="middle">{conditionOf(text, unit.status, config.scenario)}</text>
      {over > 0 && <text className="diagram-caption ds-over-label" x="323" y="127" textAnchor="middle">{text.overLimit(over)}</text>}
      <Tenants x={nodeX + 8} y={139} count={unit.tenants} limit={config.capacity} status={unit.status} />
      <g key={step}>
        <FlowParticles count={unit.tenants} tone={tone} points={[[84, 115], [140, 115], [200, 115], [nodeX, 115]]} />
      </g>
    </svg>
  );
}

export function StampsDiagram({ lane, step, config, text }: { lane: Lane; step: number; config: StampsConfig; text: StampsCopy }) {
  return (
    <svg className="diagram ds-diagram" viewBox="0 0 400 230" aria-hidden="true" data-request-flow="primary">
      <path className="route" d="M82 115 H112 M104 109 L112 115 L104 121" />
      <rect className="diagram-node" x="4" y="85" width="78" height="60" rx="8" />
      <text className="ds-title" x="43" y="121" textAnchor="middle">{text.tenants}</text>
      <rect className="diagram-node" x="112" y="85" width="98" height="60" rx="8" />
      <text className="ds-title" x="161" y="110" textAnchor="middle">{text.router[0]}</text>
      <text className="diagram-caption ds-strong" x="161" y="132" textAnchor="middle">{text.router[1]}</text>
      {lane.units.map((unit, index) => {
        const top = stampTops[index];
        const deployed = isDeployed(unit);
        return (
          <g key={index}>
            <path className={`route${deployed ? "" : " ds-route-off"}`} d={`M210 115 H230 V${stampCenter(index)} H${nodeX}`} />
            <rect className={deployed ? nodeClass(unit.status) : "diagram-node ds-off"} x={nodeX} y={top} width={nodeWidth} height={stampHeight} rx="8" />
            <text className="ds-title" x={nodeX + 8} y={top + 19}>{text.unitName("stamps", index)}</text>
            {deployed
              ? <>
                  <text className="diagram-caption" x={nodeX + nodeWidth - 8} y={top + 19} textAnchor="end">{unit.tenants}/{config.capacity}</text>
                  <text className="diagram-caption" x={nodeX + 8} y={top + 35}>{conditionOf(text, unit.status, config.scenario)}</text>
                  <Tenants x={nodeX + 8} y={top + 41} count={unit.tenants} limit={config.capacity} status={unit.status} />
                </>
              : <text className="diagram-caption" x={nodeX + 8} y={top + 40}>{text.notDeployed}</text>}
          </g>
        );
      })}
      <g key={step}>
        {lane.units.map((unit, index) => isDeployed(unit) && (
          <FlowParticles key={index} count={unit.tenants} tone={unit.status === "failing" ? "bad" : "good"}
            points={[[84, 115], [166, 115], [226, stampCenter(index)], [nodeX, stampCenter(index)]]} />
        ))}
      </g>
    </svg>
  );
}
