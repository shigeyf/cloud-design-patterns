import type { CSSProperties } from "react";
import { IsometricNode } from "../../simulation/IsometricNode";
import type { RoutingState } from "./model";

type Point = readonly [number, number];
const client: Point = [65, 182];
const gateway: Point = [180, 182];
const fork: Point = [278, 182];
const backendPoint = (index: number): Point => [365, 68 + index * 78];
const path = (points: readonly Point[]) => `M${points.map(point => point.join(" ")).join(" L")}`;

export function RoutingScene({ kind, state }: { kind: "direct" | "gateway"; state: RoutingState }) {
  const viaGateway = kind === "gateway";
  const delivery = state[kind].last;
  const selected = state.backends.findIndex(item => item.id === delivery?.target);
  const route = (index: number) => path([
    client, ...(viaGateway ? [gateway] : []), fork, [fork[0], backendPoint(index)[1]], backendPoint(index),
  ]);
  const activeRoute = selected >= 0 ? route(selected) : viaGateway && delivery ? path([client, gateway]) : null;
  const packetStyle = activeRoute ? { offsetPath: `path('${activeRoute}')` } satisfies CSSProperties : undefined;

  return (
    <svg className="gateway-routing-scene" viewBox="0 0 440 338" aria-hidden="true"
      data-request-flow={viaGateway ? "primary" : "baseline"}>
      {state.backends.map((item, index) => (
        <path key={item.id} className="gateway-routing-rail" d={route(index)} data-route={item.id} />
      ))}
      {activeRoute && <path className={`gateway-routing-rail gateway-routing-active-rail gateway-routing-active-${delivery?.outcome}`}
        d={activeRoute} data-active-target={delivery?.target ?? "none"} />}
      <IsometricNode x={client[0]} y={client[1]} scale={1.15} kind="caller" />
      {viaGateway && <IsometricNode x={gateway[0]} y={gateway[1]} scale={1.15} kind="gateway"
        state={state.changedRule !== null ? "good" : undefined} />}
      {state.backends.map((item, index) => {
        const hit = delivery?.target === item.id ? delivery : null;
        const tone = hit ? hit.outcome === "ok" ? "good" : hit.outcome === "stale" ? "wait" : "bad"
          : item.status === "retired" ? "bad" : item.status === "pending" ? "wait" : undefined;
        const [x, y] = backendPoint(index);
        return <g key={item.id}>
          <IsometricNode x={x} y={y} scale={0.9} kind="server" state={tone} />
          <text className="gateway-routing-scene-number" x="416" y={y + 3} textAnchor="middle">{index + 1}</text>
        </g>;
      })}
      {activeRoute && delivery && <g key={state.step}>
        <circle className="gateway-routing-packet gateway-routing-request" r="7" style={packetStyle} data-packet="request" />
        {selected >= 0 && delivery.outcome !== "unreachable" &&
          <circle className={`gateway-routing-packet gateway-routing-response gateway-routing-response-${delivery.outcome}`}
            r="6" style={packetStyle} data-packet="response" />}
      </g>}
    </svg>
  );
}
