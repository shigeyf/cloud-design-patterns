import { useId } from "react";
import { IsometricNode } from "../../simulation/IsometricNode";
import type { QuarantineCopy } from "./copy";
import type { Lane, QuarantineEvent } from "./model";

type Route = "direct" | "arrival" | "promote" | "isolate" | "pull";

const paths: Record<Route, { forward: string; back: string }> = {
  direct: { forward: "M108 77 H402", back: "M402 89 H108" },
  arrival: { forward: "M108 77 H187", back: "M187 89 H108" },
  promote: { forward: "M293 77 H402", back: "M402 89 H293" },
  isolate: { forward: "M260 105 L311 168", back: "M321 164 L270 101" },
  pull: { forward: "M431 106 L390 168", back: "M400 172 L441 110" },
};

function activeRoute(event: QuarantineEvent | null, lane: Lane, protectedLane: boolean): Route | undefined {
  if (!event || !lane.outcome || lane.outcome === "idle") return undefined;
  if (event.kind === "arrive") return protectedLane ? "arrival" : "direct";
  if (event.kind === "scan" && protectedLane) return lane.outcome === "isolated" ? "isolate" : "promote";
  if (event.kind === "update" && lane.outcome === "pulled") return "pull";
  return undefined;
}

export function QuarantineScene({ lane, event, step, protectedLane, text }: {
  lane: Lane; event: QuarantineEvent | null; step: number; protectedLane: boolean; text: QuarantineCopy;
}) {
  const active = activeRoute(event, lane, protectedLane);
  const marker = useId();
  const routes: Route[] = protectedLane ? ["arrival", "promote", "isolate", "pull"] : ["direct"];
  const tone = lane.outcome === "harmed" || lane.outcome === "isolated" || lane.outcome === "pulled"
    ? "bad" : lane.outcome === "held" ? "wait" : "good";
  return (
    <svg className="qr-scene" viewBox="0 0 510 242" aria-hidden="true"
      data-request-flow={protectedLane ? "primary" : "baseline"} data-active-route={active}>
      <defs>
        <marker id={marker} viewBox="0 0 6 6" refX="5" refY="3" markerWidth="5" markerHeight="5" orient="auto">
          <path d="M0 0 L6 3 L0 6 Z" fill="context-stroke" />
        </marker>
      </defs>
      <ellipse className="qr-shadow" cx="58" cy="99" rx="48" ry="15" />
      {protectedLane && <ellipse className="qr-shadow" cx="240" cy="99" rx="48" ry="15" />}
      <ellipse className="qr-shadow" cx="452" cy="99" rx="48" ry="15" />
      {protectedLane && <ellipse className="qr-shadow" cx="350" cy="192" rx="48" ry="15" />}
      {routes.map(route => (
        <g key={route} className={`qr-route${active === route ? " is-active" : ""}`} data-route={route}>
          <path className="qr-rail" d={paths[route].forward} markerEnd={`url(#${marker})`} />
          <path className="qr-return" d={paths[route].back} markerEnd={`url(#${marker})`} />
        </g>
      ))}
      <IsometricNode x={58} y={84} kind="caller" scale={1.2} />
      {protectedLane && <IsometricNode x={240} y={84} kind="gateway" scale={1.2} state="wait" />}
      <IsometricNode x={452} y={84} kind="server" scale={1.2}
        state={lane.places.some((place, index) => place === "trusted" && index === lane.touched && lane.outcome === "harmed") ? "bad" : "good"} />
      {protectedLane && <IsometricNode x={350} y={178} kind="server" scale={1.1} state="bad" />}
      <text x="58" y="139" textAnchor="middle">{text.source}</text>
      {protectedLane && <text x="210" y="135" textAnchor="middle">{text.quarantine}</text>}
      <text x="466" y="135" textAnchor="middle">{text.trusted}</text>
      {protectedLane && <text x="350" y="227" textAnchor="middle">{text.isolated}</text>}
      {active && <g key={step} data-transfer={active}>
        <g className={`qr-packet ${tone}`} style={{ offsetPath: `path("${paths[active].forward}")` }}>
          <circle r="10" />
          <text y="4" textAnchor="middle">{lane.touched === null ? "" : "ABC"[lane.touched]}</text>
        </g>
        <g className={`qr-packet qr-ack ${tone}`} style={{ offsetPath: `path("${paths[active].back}")` }}>
          <circle r="6" />
          <path d={tone === "bad" ? "M-2.5 -2.5l5 5m0-5l-5 5" : tone === "wait" ? "M-2 -3v6m4-6v6" : "M-3 0l2 2 4-4"} />
        </g>
      </g>}
    </svg>
  );
}
