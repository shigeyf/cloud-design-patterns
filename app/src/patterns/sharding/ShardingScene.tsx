import type { CSSProperties } from "react";
import { IsometricNode } from "../../simulation/IsometricNode";
import type { ShardingText } from "./copy";
import { overflow } from "./model";

type RouteStyle = CSSProperties & { "--sh-path": string };

function Route({ y, targetY, load, capacity, index }: {
  y: number; targetY: number; load: number; capacity: number; index: number;
}) {
  const outbound = `M 125 ${y - 6} H 165 V ${targetY - 6} H 245`;
  const inbound = `M 125 ${y + 6} H 178 V ${targetY + 6} H 245`;
  const pathStyle = (path: string): RouteStyle => ({ "--sh-path": `path("${path}")` });
  return (
    <g data-route={index}>
      <path className="sh-rail sh-outbound" d={outbound} />
      <path className="sh-rail sh-inbound" d={inbound} />
      {load > 0 && <>
        <circle className="sh-packet sh-request" r="7" style={pathStyle(outbound)} data-traffic="request" />
        {Math.min(load, capacity) > 0 && <circle className="sh-packet sh-response sh-success" r="6"
          style={pathStyle(inbound)} data-traffic="served" />}
        {overflow(load, capacity) > 0 && <circle className="sh-packet sh-response sh-failure" r="6"
          style={pathStyle(inbound)} data-traffic="rejected" />}
      </>}
    </g>
  );
}

export function ShardingScene({ loads, capacity, step, sharded, text }: {
  loads: readonly number[]; capacity: number; step: number; sharded: boolean; text: ShardingText;
}) {
  const height = 115 * loads.length + 45;
  const sourceY = height / 2;
  return (
    <div className="sh-scene">
      <svg className="sh-stage" viewBox={`0 0 370 ${height}`} aria-hidden="true">
        <g key={step}>
          {loads.map((load, index) => <Route key={index} y={sourceY} targetY={100 + index * 115}
            load={load} capacity={capacity} index={index} />)}
        </g>
        <IsometricNode x={78} y={sourceY} kind={sharded ? "gateway" : "caller"} scale={1.08} />
        <text className="sh-stage-label" x="78" y={sourceY + 39}>{sharded ? text.router : text.app}</text>
        {loads.map((load, index) => {
          const y = 100 + index * 115;
          return <g key={index}>
            <IsometricNode x={293} y={y} kind="server" scale={1.08}
              state={load > capacity ? "bad" : load > 0 ? "good" : undefined} />
            <text className="sh-stage-label" x="293" y={y + 35}>{sharded ? text.shard(index) : text.store}</text>
            <text className="sh-stage-load" x="293" y={y + 50}>{text.load(load, capacity)}</text>
          </g>;
        })}
      </svg>
      <p className="sh-legend">{text.trafficLegend}</p>
    </div>
  );
}
