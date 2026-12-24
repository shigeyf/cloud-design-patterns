import type { CSSProperties } from "react";
import { IsometricNode } from "../../simulation/IsometricNode";
import type { CacheAsideState } from "./model";

type Lane = "direct" | "guarded";
type Route = "cache" | "database";
type Packet = { route: Route; direction: "request" | "response"; action: string; order: number; stale?: boolean };

function traffic(state: CacheAsideState, lane: Lane): Packet[] {
  const last = state.last;
  if (!last || last.operation.kind === "restart") return [];
  const packets: Packet[] = [];
  const exchange = (route: Route, action: string, stale = false) => {
    packets.push({ route, action, direction: "request", order: packets.length });
    packets.push({ route, action, direction: "response", order: packets.length, stale });
  };
  const outcome = last[lane];
  if (last.operation.kind === "update") {
    exchange("database", "UPDATE");
    if (lane === "guarded" && outcome.kind === "update" && outcome.invalidated) exchange("cache", "DEL");
  } else if (lane === "direct") {
    exchange("database", "SELECT");
  } else if (outcome.kind === "read") {
    exchange("cache", "GET", outcome.stale);
    if (outcome.source === "db") {
      exchange("database", "SELECT");
      exchange("cache", "SET");
    }
  }
  return packets;
}

const paths = {
  cache: { request: "M110 109 L205 64", response: "M205 73 L110 118" },
  database: { request: "M110 126 L205 181", response: "M205 190 L110 135" },
} as const;

export function CacheScene({ state, lane, labels }: {
  state: CacheAsideState; lane: Lane; labels: { app: string; cache: string; database: string };
}) {
  const packets = traffic(state, lane);
  return (
    <svg className="ca-scene" viewBox="0 0 310 230" aria-hidden="true" focusable="false">
      {(["cache", "database"] as const).map(route => {
        if (route === "cache" && lane === "direct") return null;
        return <g key={route}>
          <path className="ca-rail ca-request-rail" d={paths[route].request} />
          <path className="ca-rail ca-response-rail" d={paths[route].response} />
        </g>;
      })}
      <IsometricNode x={70} y={122} kind="caller" scale={0.9} />
      {lane === "guarded" && <IsometricNode x={245} y={69} kind="gateway" scale={0.9}
        state={state.last?.guarded.kind === "read" && state.last.guarded.stale ? "bad" : undefined} />}
      <IsometricNode x={245} y={185} kind="server" scale={0.9} />
      <text className="ca-device-label" x="70" y="160">{labels.app}</text>
      {lane === "guarded" && <text className="ca-device-label" x="245" y="106">{labels.cache}</text>}
      <text className="ca-device-label" x="245" y="225">{labels.database}</text>
      {packets.map(packet => (
        <g key={`${state.step}-${packet.order}`} className="ca-packet" data-route={packet.route}
          data-direction={packet.direction} data-action={packet.action} data-stale={packet.stale || undefined}
          style={{ offsetPath: `path('${paths[packet.route][packet.direction]}')`, animationDelay: `${packet.order * 330}ms` } as CSSProperties}>
          <circle r="7" />
          <path d={packet.direction === "request" ? "M-3-2 L0 1 L3-2" : "M-3 0 L-1 2 L3-2"} />
        </g>
      ))}
    </svg>
  );
}
