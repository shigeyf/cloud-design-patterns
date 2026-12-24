import type { CSSProperties } from "react";
import { IsometricBlock, IsometricNode } from "../../simulation/IsometricNode";
import type { BffCopy } from "./copy";
import type { BffState, ClientId, Lane } from "./model";

const clients = ["web", "mobile"] as const;
const clientY = { web: 90, mobile: 210 } as const;

function route(id: ClientId, shared: boolean) {
  const from = clientY[id] - 8;
  const middle = (shared ? 150 : clientY[id]) - 8;
  return {
    ingress: `M 96 ${from} L 192 ${middle}`,
    egress: `M 258 ${middle} L 377 142`,
  };
}

function Phone({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(1.2)`} className="iso-node bff-phone" aria-hidden="true">
      <g className="iso-base"><IsometricBlock u={-22} v={-22} z={0} width={44} depth={44} height={6} /></g>
      <IsometricBlock u={-12} v={-8} z={6} width={24} depth={16} height={36} />
      <g transform="matrix(1 .5 0 1 -4 -52)">
        <rect x="2" y="3" width="20" height="27" rx="2" className="iso-panel" />
        <path d="M7 10h10M7 15h10M7 20h6" className="iso-mark" />
        <circle cx="12" cy="26" r="1" className="bff-phone-button" />
      </g>
    </g>
  );
}

function Packet({ path, stage, response, failed }: { path: string; stage: number; response?: boolean; failed?: boolean }) {
  return (
    <g className="bff-packet" data-response={response || undefined} data-failed={failed || undefined}
      style={{ "--bff-path": `path("${path}")`, "--bff-stage": stage } as CSSProperties}>
      <circle r="6" />
      {response ? <path d={failed ? "M-2.5-2.5l5 5m0-5-5 5" : "M-3 0l2 2 4-4"} /> : <circle className="bff-glint" cx="-2" cy="-2" r="1.7" />}
    </g>
  );
}

export function BffScene({ shared, state, lane, text, reducedMotion }: {
  shared: boolean; state: BffState; lane: Lane; text: BffCopy; reducedMotion: boolean;
}) {
  const event = state.event;
  const active = event?.kind === "request" ? event.client : null;
  const failed = active !== null && lane[active].last?.failed === true;
  const changing = event && event.kind !== "request";
  return (
    <div className="bff-scene">
      <svg className="bff-stage" viewBox="0 0 480 255" aria-hidden="true" focusable="false">
        <path className="bff-ground" d="M5 128 228 15 475 128 252 245Z" />
        {[...clients].sort((a, b) => Number(a === active) - Number(b === active)).map(id => {
          const paths = route(id, shared);
          return <g key={id} className="bff-route" data-active={active === id || undefined}>
            <path className="bff-rail-bed" d={paths.ingress} /><path className="bff-rail" d={paths.ingress} />
            <path className="bff-rail-bed" d={paths.egress} /><path className="bff-rail" d={paths.egress} />
          </g>;
        })}
        <IsometricNode x={64} y={90} kind="caller" scale={1.2} />
        <Phone x={64} y={210} />
        {shared
          ? <IsometricNode x={225} y={150} kind="gateway" scale={1.2} state={changing ? "wait" : undefined} />
          : clients.map(id => <IsometricNode key={id} x={225} y={clientY[id]} kind="gateway" scale={1.2} state={changing && id === "web" ? "wait" : undefined} />)}
        <IsometricNode x={410} y={150} kind="server" scale={1.2} />
        <g className="bff-scene-labels">
          <text x="64" y="125">Web</text><text x="64" y="245">{text.sceneMobile}</text>
          {shared ? <text x="225" y="185">API</text> : <>
            <text x="225" y="125">Web BFF</text><text x="225" y="245">{text.sceneMobile} BFF</text>
          </>}
          <text x="410" y="185">{text.sceneServices}</text>
        </g>
        {!reducedMotion && active && (() => {
          const paths = route(active, shared);
          return <g key={state.step}>
            <Packet path={paths.ingress} stage={0} />
            <Packet path={paths.egress} stage={1} />
            <Packet path={paths.egress} stage={2} response />
            <Packet path={paths.ingress} stage={3} response failed={failed} />
          </g>;
        })()}
      </svg>
      <p className="bff-flow-key">{text.sceneFlow}</p>
    </div>
  );
}
