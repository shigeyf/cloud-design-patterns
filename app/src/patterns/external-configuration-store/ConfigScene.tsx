import type { CSSProperties } from "react";
import { IsometricBlock, IsometricNode } from "../../simulation/IsometricNode";
import type { ConfigEvent, Lane } from "./model";

type Route = { path: string; phase: "request" | "response"; outcome?: "good" | "bad" };

export function configRoutes(name: "with" | "without", event: ConfigEvent | null, lane: Lane): Route[] {
  if (!event) return [];
  if (event.kind !== "apply") return [
    { path: "M96 82 H174", phase: "request" },
    { path: "M174 96 H96", phase: "response", outcome: "good" },
  ];
  const outcome = lane.instances[event.index] <= 0 ? "bad" : "good";
  return name === "with" ? [
    { path: "M324 82 H246", phase: "request" },
    { path: "M246 96 H324", phase: "response", outcome },
  ] : [
    { path: "M246 82 H324", phase: "request" },
    { path: "M324 96 H246", phase: "response", outcome },
  ];
}

export function ConfigScene({ name, lane, event, step, reducedMotion }: {
  name: "with" | "without"; lane: Lane; event: ConfigEvent | null; step: number; reducedMotion: boolean;
}) {
  const routes = configRoutes(name, event, lane);
  return (
    <svg className="ecs-stage" viewBox="0 0 420 140" aria-hidden="true" focusable="false">
      <path className="ecs-ground-edge" d="M4 86 135 20H285L416 86 285 138H135L4 94Z" />
      <path className="ecs-ground" d="M4 86 135 20H285L416 86 285 131H135Z" />
      <g className="ecs-rails">
        <path className="ecs-rail-request" d="M96 82H174 M246 82H324" />
        <path className="ecs-rail-response" d="M96 96H174 M246 96H324" />
        <path className="ecs-rail-arrow" d={name === "with"
          ? "M130 78l6 4-6 4 M293 78l-6 4 6 4 M289 92l6 4-6 4 M140 92l-6 4 6 4"
          : "M130 78l6 4-6 4 M282 78l6 4-6 4 M298 92l-6 4 6 4 M140 92l-6 4 6 4"} />
      </g>
      <IsometricNode x={56} y={91} kind="caller" scale={1.18} />
      {name === "without" ? <IsometricNode x={210} y={91} kind="gateway" scale={1.18} state={lane.target <= 0 ? "bad" : undefined} /> :
        <g transform="translate(210 91)" className="ecs-store" data-state={lane.target <= 0 ? "bad" : undefined}>
          <g className="ecs-store-base"><IsometricBlock u={-25} v={-25} z={0} width={50} depth={50} height={7} /></g>
          <IsometricBlock u={-20} v={-18} z={7} width={40} depth={36} height={42} />
          <g transform="matrix(1 .5 0 1 -38 -57)">
            <rect className="ecs-store-panel" x="4" y="4" width="32" height="28" rx="2" />
            <ellipse className="ecs-store-mark" cx="20" cy="12" rx="10" ry="3" />
            <path className="ecs-store-mark" d="M10 12v11c0 4 20 4 20 0V12M10 18c0 4 20 4 20 0" />
          </g>
        </g>}
      <IsometricNode x={364} y={91} kind="server" scale={1.18}
        state={lane.touched === null ? undefined : lane.instances[lane.touched] <= 0 ? "bad" : "good"} />
      {!reducedMotion && routes.map(route => (
        <g key={`${step}-${route.phase}`} className={`ecs-packet ecs-packet-${route.phase}`}
          data-phase={route.phase} data-outcome={route.outcome}
          style={{ "--ecs-path": `path("${route.path}")` } as CSSProperties}>
          <circle r="6.5" />
          {route.phase === "response"
            ? <path d={route.outcome === "bad" ? "M-2.5-2.5l5 5m0-5-5 5" : "M-3 0l2 2 4-4"} />
            : <circle className="ecs-packet-glint" cx="-2" cy="-2" r="1.8" />}
        </g>
      ))}
    </svg>
  );
}
