import type { CSSProperties } from "react";
import { IsometricNode } from "../../simulation/IsometricNode";
import type { AggregationCopy } from "./copy";
import type { Call, Plan } from "./model";
import { callPacket, callState, callTrips, gatewayPacket, gatewayTrips, tripFrames } from "./scene-state";
import type { Packet, Trip } from "./scene-state";

type Point = readonly [number, number];

const client: Point = [65, 165];
const gateway: Point = [270, 165];
const serverX = 525;
const serverY = [65, 160, 255] as const;

function Route({ from, to, packet, trips = [], previous, clock, fast = false, reducedMotion }: {
  from: Point; to: Point; packet: Packet | null; trips?: Trip[]; previous: number; clock: number; fast?: boolean; reducedMotion: boolean;
}) {
  const position = packet ? packet.direction === "request" ? packet.progress : 1 - packet.progress : 0;
  const x = from[0] + (to[0] - from[0]) * position;
  const y = from[1] + (to[1] - from[1]) * position;
  return <g>
    <line x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]}
      className={`gateway-aggregation-route${fast ? " gateway-aggregation-route-fast" : ""}`} />
    {packet && <g className={`gateway-aggregation-packet${clock > previous ? " gateway-aggregation-static" : ""} ${packet.direction}${packet.failed ? " failed" : ""}`}
      transform={`translate(${x} ${y})`}>
      <circle r="7" />
      {packet.direction === "response" && <path d={packet.failed ? "M-3-3l6 6m0-6-6 6" : "M-3 0l2 2 4-4"} />}
    </g>}
    {!reducedMotion && tripFrames(trips, previous, clock).map(trip => {
      const source = trip.direction === "request" ? from : to;
      const destination = trip.direction === "request" ? to : from;
      const at = (fraction: number): Point => [
        source[0] + (destination[0] - source[0]) * fraction,
        source[1] + (destination[1] - source[1]) * fraction,
      ];
      const start = at(trip.startProgress);
      const end = at(trip.endProgress);
      const interval = clock - previous;
      const style = {
        "--start-x": `${start[0]}px`, "--start-y": `${start[1]}px`,
        "--end-x": `${end[0]}px`, "--end-y": `${end[1]}px`,
        "--end-opacity": trip.continues ? 1 : 0,
        animationDelay: `${(Math.max(trip.from, previous) - previous) / interval * 700}ms`,
        animationDuration: `${(Math.min(trip.to, clock) - Math.max(trip.from, previous)) / interval * 700}ms`,
      } as CSSProperties;
      return <g key={`${trip.direction}-${trip.from}-${clock}`} className={`gateway-aggregation-packet gateway-aggregation-trip ${trip.direction}${trip.failed ? " failed" : ""}`} style={style}>
        <circle r="7" />
        {trip.direction === "response" && <path d={trip.failed ? "M-3-3l6 6m0-6-6 6" : "M-3 0l2 2 4-4"} />}
      </g>;
    })}
  </g>;
}

export function AggregationScene({ kind, plan, clock, previous, text, reducedMotion }: {
  kind: "direct" | "gateway"; plan: Plan; clock: number; previous: number; text: AggregationCopy; reducedMotion: boolean;
}) {
  const viaGateway = kind === "gateway";
  const calls: readonly Call[] = viaGateway ? plan.gateway.calls : plan.direct.calls;
  const gatewayState = clock >= plan.gateway.waitEnd
    ? plan.gateway.response === "error" ? "bad" : "good"
    : clock >= plan.gateway.calls[0].start ? "wait" : undefined;
  return <div className="gateway-aggregation-scene">
    <svg viewBox="0 0 600 290" aria-hidden="true" focusable="false">
      {viaGateway && <Route from={[108, 157]} to={[226, 157]} packet={gatewayPacket(plan.gateway, clock)}
        trips={gatewayTrips(plan.gateway)} previous={previous} clock={clock} reducedMotion={reducedMotion} />}
      {calls.map((call, index) => <Route key={call.id}
        from={viaGateway ? [311, 157] : [108, 157]} to={[487, serverY[index] - 8]}
        packet={callPacket(call, clock)} trips={callTrips(call)} previous={previous} clock={clock} fast={viaGateway} reducedMotion={reducedMotion} />)}
      <IsometricNode x={client[0]} y={client[1]} kind="caller" scale={1.05} />
      {viaGateway && <IsometricNode x={gateway[0]} y={gateway[1]} kind="gateway" scale={1.05} state={gatewayState} />}
      {calls.map((call, index) => <g key={call.id}>
        <IsometricNode x={serverX} y={serverY[index]} kind="server" scale={.8} state={callState(call, clock)} />
        <text x={serverX} y={serverY[index] + 24} textAnchor="middle" className="gateway-aggregation-node-label">{text.services[call.id]}</text>
      </g>)}
      <text x={client[0]} y="202" textAnchor="middle" className="gateway-aggregation-node-label">{text.sceneClient}</text>
      {viaGateway && <text x={gateway[0]} y="202" textAnchor="middle" className="gateway-aggregation-node-label">{text.sceneGateway}</text>}
    </svg>
  </div>;
}
