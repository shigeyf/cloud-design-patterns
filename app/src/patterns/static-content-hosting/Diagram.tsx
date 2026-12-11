import { FlowParticles } from "../../simulation/FlowParticles";
import type { HostingCopy } from "./copy";
import { appCapacity } from "./model";
import type { HostingState, Lane, Path } from "./model";

const particleCount = (requests: number) => Math.min(4, Math.max(1, Math.round(requests / 4)));

function LoadBar({ x, y, width, load }: { x: number; y: number; width: number; load: number }) {
  return (
    <>
      <rect className="slot" x={x} y={y} width={width} height="10" rx="3" />
      <rect className={`sch-fill${load > 100 ? " sch-over" : ""}`} x={x} y={y} width={width * Math.min(load, 100) / 100} height="10" rx="3" />
    </>
  );
}

function DirectDiagram({ lane, step, text }: { lane: Lane; step: number; text: HostingCopy }) {
  const tone = lane.backlog > 0 ? "bad" : "good";
  return (
    <svg className="diagram sch-diagram" viewBox="0 0 400 152" aria-hidden="true" data-request-flow="baseline">
      <path className="route" d="M78 66 L150 46" />
      <path className="route" d="M78 84 L150 104" />
      <text className="diagram-caption" x="112" y="38" textAnchor="middle">{text.kinds[0]}</text>
      <text className="diagram-caption" x="112" y="126" textAnchor="middle">{text.kinds[1]}</text>
      <rect className="diagram-node" x="4" y="56" width="74" height="40" rx="8" />
      <text x="41" y="81" textAnchor="middle">{text.users}</text>
      <rect className={`diagram-node${lane.backlog > 0 ? " sch-short" : ""}`} x="150" y="4" width="246" height="144" rx="8" />
      <text x="164" y="26">{text.app}</text>
      <LoadBar x={164} y={36} width={218} load={lane.load} />
      <text className="diagram-caption" x="164" y="68">{text.loadCaption(lane.load, appCapacity)}</text>
      <text className="diagram-caption" x="164" y="92">{text.appBreakdown(lane.staticRequests, lane.dynamicRequests)}</text>
      {lane.backlog > 0 && <text className="diagram-caption sch-unserved" x="164" y="116">{text.backlog(lane.backlog)}</text>}
      <g key={step}>
        <FlowParticles count={particleCount(lane.staticRequests)} tone={tone} points={[[80, 64], [105, 58], [128, 52], [150, 46]]} />
        <FlowParticles count={particleCount(lane.dynamicRequests)} tone={tone} points={[[80, 86], [105, 92], [128, 98], [150, 104]]} />
      </g>
    </svg>
  );
}

function OffloadedDiagram({ lane, state, ttl, text }: { lane: Lane; state: HostingState; ttl: number; text: HostingCopy }) {
  const cache = lane.cache && { version: lane.cache.version, age: state.step - lane.cache.filledAt };
  const fresh = lane.hits - lane.stale;
  return (
    <svg className="diagram sch-diagram" viewBox="0 0 400 152" aria-hidden="true" data-request-flow="primary">
      <path className="route" d="M78 66 L110 38" />
      <path className="route" d="M260 38 H286" />
      <path className="route" d="M78 84 L110 119" />
      <rect className="diagram-node" x="4" y="56" width="74" height="40" rx="8" />
      <text x="41" y="81" textAnchor="middle">{text.users}</text>
      <rect className={`diagram-node${lane.stale > 0 ? " sch-short" : ""}`} x="110" y="4" width="150" height="68" rx="8" />
      <text x="122" y="24">Front Door</text>
      <text className="diagram-caption" x="122" y="43">{text.edgeResult(lane.hits, lane.misses)}</text>
      <text className="diagram-caption" x="122" y="62">{text.cacheCaption(cache, ttl)}</text>
      <rect className="diagram-node" x="286" y="4" width="110" height="68" rx="8" />
      <text x="298" y="24">{text.originNode}</text>
      <text className="diagram-caption" x="298" y="42">{text.originCaption(state.originVersion)}</text>
      <rect className="diagram-node" x="110" y="90" width="286" height="58" rx="8" />
      <text x="122" y="110">{text.app}</text>
      <text className="diagram-caption" x="122" y="127">{text.appDynamic(lane.dynamicRequests, lane.load)}</text>
      <LoadBar x={122} y={133} width={262} load={lane.load} />
      <g key={state.step}>
        {fresh > 0 && <FlowParticles count={particleCount(fresh)} tone="good" points={[[80, 64], [92, 55], [102, 46], [112, 38]]} />}
        {lane.stale > 0 && <FlowParticles count={particleCount(lane.stale)} tone="bad" points={[[80, 64], [92, 55], [102, 46], [112, 38]]} />}
        {lane.misses > 0 && <FlowParticles count={1} tone="wait" points={[[258, 38], [267, 38], [277, 38], [286, 38]]} />}
        <FlowParticles count={particleCount(lane.dynamicRequests)} tone="good" points={[[80, 86], [92, 96], [102, 106], [112, 119]]} />
      </g>
    </svg>
  );
}

export function Diagram({ path, lane, state, ttl, text }: {
  path: Path;
  lane: Lane;
  state: HostingState;
  ttl: number;
  text: HostingCopy;
}) {
  return path === "direct"
    ? <DirectDiagram lane={lane} step={state.step} text={text} />
    : <OffloadedDiagram lane={lane} state={state} ttl={ttl} text={text} />;
}
