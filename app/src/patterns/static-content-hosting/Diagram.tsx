import type { CSSProperties } from "react";
import { IsometricNode } from "../../simulation/IsometricNode";
import type { HostingCopy } from "./copy";
import { appCapacity } from "./model";
import type { HostingState, Lane, Path } from "./model";

type Point = readonly [number, number];
type Tone = "good" | "wait" | "bad";

function Route({ name, from, to, active, tone = "good", origin = false }: {
  name: string; from: Point; to: Point; active: boolean; tone?: Tone; origin?: boolean;
}) {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const length = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx) * 180 / Math.PI;
  return (
    <g className="sch-route" data-route={name} transform={`translate(${from.join(" ")}) rotate(${angle})`}>
      <line className="sch-request-line" x2={length} y1="-5" y2="-5" />
      <line className="sch-response-line" x2={length} y1="5" y2="5" />
      <path className="sch-arrows" d={`M${length / 2 - 3} -8l4 3-4 3 M${length / 2 + 3} 2l-4 3 4 3`} />
      {active && <g key={name} style={{ "--sch-distance": `${length}px` } as CSSProperties}>
        <g className={`sch-packet sch-request${origin ? " sch-origin-request" : ""}`} data-packet="request">
          <circle cy="-5" r="7" /><path d="M-3 -5h6m-2 -2 2 2-2 2" />
        </g>
        <g className={`sch-packet sch-response sch-${tone}${origin ? " sch-origin-response" : ""}`} data-packet="response" data-tone={tone}>
          <circle cy="5" r="7" /><path d="M-3 5h6m-4 -2-2 2 2 2" />
        </g>
      </g>}
    </g>
  );
}

function DirectDiagram({ lane, step, text }: { lane: Lane; step: number; text: HostingCopy }) {
  const active = step > 0;
  return (
    <div className="sch-scene">
      <svg className="sch-stage" viewBox="0 0 400 180" aria-hidden="true" data-request-flow="baseline">
        <g key={step}>
          <Route name="static-app" from={[128, 96]} to={[272, 96]} active={active} tone={lane.backlog > 0 ? "wait" : "good"} />
          <Route name="dynamic-app" from={[128, 122]} to={[272, 122]} active={active} tone={lane.backlog > 0 ? "wait" : "good"} />
        </g>
        <text className="sch-route-label" x="200" y="82">{text.kinds[0]}</text>
        <text className="sch-route-label" x="200" y="147">{text.kinds[1]}</text>
        <IsometricNode x={78} y={120} scale={1.18} kind="caller" />
        <IsometricNode x={322} y={120} scale={1.18} kind="server" state={lane.backlog > 0 ? "bad" : undefined} />
        <text className="sch-node-label" x="78" y="163">{text.users}</text>
        <text className="sch-node-label" x="322" y="163">{text.app}</text>
      </svg>
      <div className="sch-scene-details">
        <span>{text.appBreakdown(lane.staticRequests, lane.dynamicRequests)}</span>
        <span>{text.loadCaption(lane.load, appCapacity)}{lane.backlog > 0 && ` · ${text.backlog(lane.backlog)}`}</span>
      </div>
    </div>
  );
}

function OffloadedDiagram({ lane, state, ttl, text }: { lane: Lane; state: HostingState; ttl: number; text: HostingCopy }) {
  const cache = lane.cache && { version: lane.cache.version, age: state.step - lane.cache.filledAt };
  const active = state.step > 0;
  return (
    <div className="sch-scene">
      <svg className="sch-stage" viewBox="0 0 400 276" aria-hidden="true" data-request-flow="primary">
        <g key={state.step}>
          <Route name="static-edge" from={[98, 94]} to={[153, 94]} active={active} tone={lane.stale > 0 ? "bad" : "good"} />
          <Route name="edge-origin" from={[247, 94]} to={[302, 94]} active={active && lane.misses > 0} tone="good" origin />
          <Route name="dynamic-app" from={[92, 113]} to={[160, 214]} active={active} tone={lane.backlog > 0 ? "wait" : "good"} />
        </g>
        <IsometricNode x={55} y={100} scale={1.08} kind="caller" />
        <IsometricNode x={200} y={100} scale={1.08} kind="gateway" state={lane.stale > 0 ? "bad" : undefined} />
        <IsometricNode x={345} y={100} scale={1.08} kind="server" />
        <IsometricNode x={200} y={235} scale={1.08} kind="server" state={lane.backlog > 0 ? "bad" : undefined} />
        <text className="sch-node-label" x="55" y="137">{text.users}</text>
        <text className="sch-node-label" x="200" y="137">Front Door</text>
        <text className="sch-node-label" x="345" y="137">{text.originNode}</text>
        <text className="sch-node-label" x="200" y="271">{text.app}</text>
        <text className="sch-route-label" x="72" y="174">{text.kinds[1]}</text>
      </svg>
      <div className="sch-scene-details">
        <span>Front Door: {text.edgeResult(lane.hits, lane.misses)} · {text.cacheCaption(cache, ttl)}</span>
        <span>{text.originNode}: {text.originCaption(state.originVersion)}</span>
        <span>{text.app}: {text.appDynamic(lane.dynamicRequests, lane.load)}{lane.backlog > 0 && ` · ${text.backlog(lane.backlog)}`}</span>
      </div>
    </div>
  );
}

export function Diagram({ path, lane, state, ttl, text }: {
  path: Path; lane: Lane; state: HostingState; ttl: number; text: HostingCopy;
}) {
  return path === "direct"
    ? <DirectDiagram lane={lane} step={state.step} text={text} />
    : <OffloadedDiagram lane={lane} state={state} ttl={ttl} text={text} />;
}
