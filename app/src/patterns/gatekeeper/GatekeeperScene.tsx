import type { CSSProperties } from "react";
import { IsometricNode } from "../../simulation/IsometricNode";
import type { GatekeeperCopy } from "./copy";
import type { Outcome, Request } from "./model";

type Point = readonly [number, number];
type Segment = { from: Point; to: Point };

const front: Segment = { from: [112, 78], to: [188, 78] };
const inner: Segment = { from: [292, 78], to: [368, 78] };
const baseline: Segment = { from: [112, 78], to: [368, 78] };
const bypassFirst: Segment = { from: [105, 108], to: [300, 146] };
const bypassLast: Segment = { from: [300, 146], to: [370, 108] };
const reverse = ({ from, to }: Segment): Segment => ({ from: to, to: from });
const shift = ({ from, to }: Segment, dy: number): Segment => ({
  from: [from[0], from[1] + dy], to: [to[0], to[1] + dy],
});

function Track({ segment, type, active, packet, delay = 0, outcome }: {
  segment: Segment; type: "request" | "response" | "bypass"; active: boolean;
  packet: boolean; delay?: number; outcome?: Outcome;
}) {
  const { from: [x, y], to: [endX, endY] } = segment;
  const length = Math.hypot(endX - x, endY - y);
  const angle = Math.atan2(endY - y, endX - x) * 180 / Math.PI;
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`} data-route={type} data-active={active}>
      <line className={`gk-track gk-track-${type}`} x2={length} />
      <path className="gk-arrow" transform={`translate(${length / 2} 0)`} d="M-5-4 0 0-5 4" />
      {packet && <g className={`gk-packet gk-packet-${type}`} data-outcome={outcome}
        style={{ "--gk-distance": `${length}px`, animationDelay: `${delay * 350}ms` } as CSSProperties}>
        <circle r="8" />
        {type !== "response" ? <circle className="gk-glint" cx="-2.5" cy="-2.5" r="2" /> :
          <path className="gk-packet-mark" d={outcome === "served" ? "M-4 0l3 3 5-6" :
            outcome === "exposed" ? "M0-4v5m0 3v.1" : "M-3-3l6 6m0-6-6 6"} />}
      </g>}
    </g>
  );
}

export function GatekeeperScene({ gated, reachable, request, outcome, step, reducedMotion, text }: {
  gated: boolean; reachable: boolean; request: Request | null; outcome: Outcome | null;
  step: number; reducedMotion: boolean; text: GatekeeperCopy;
}) {
  const direct = gated && request?.route === "direct";
  const gateway = !!request && !direct;
  const forward = gateway && (!gated || outcome !== "rejected");
  const stopped = direct && outcome === "blocked";
  const animate = !!request && !!outcome && !reducedMotion;
  const returnStart = gated ? (outcome === "rejected" ? 1 : 2) : 1;
  return (
    <div className="gk-scene" data-request-flow={gated ? "primary" : "baseline"}>
      <svg className="gk-stage" viewBox="0 0 480 175" aria-hidden="true">
        <g className="gk-shadows">
          <ellipse cx="62" cy="103" rx="51" ry="22" />
          {gated && <ellipse cx="240" cy="103" rx="51" ry="22" />}
          <ellipse cx="418" cy="103" rx="51" ry="22" />
        </g>
        <g key={step}>
          <Track segment={gated ? front : baseline} type="request" active={gateway}
            packet={animate && gateway} outcome={outcome ?? undefined} />
          <Track segment={reverse(shift(gated ? front : baseline, 11))} type="response" active={gateway}
            packet={animate && gateway} delay={returnStart + (gated && forward ? 1 : 0)} outcome={outcome ?? undefined} />
          {gated && <>
            <Track segment={inner} type="request" active={forward} packet={animate && forward} delay={1} outcome={outcome ?? undefined} />
            <Track segment={reverse(shift(inner, 11))} type="response" active={forward}
              packet={animate && forward} delay={2} outcome={outcome ?? undefined} />
            <Track segment={bypassFirst} type="bypass" active={!!direct} packet={animate && !!direct} outcome={outcome ?? undefined} />
            <Track segment={bypassLast} type="bypass" active={!!direct && !stopped}
              packet={animate && !!direct && !stopped} delay={1} outcome={outcome ?? undefined} />
            <Track segment={reverse(shift(bypassFirst, 8))} type="response" active={!!direct}
              packet={animate && !!direct} delay={stopped ? 1 : 3} outcome={outcome ?? undefined} />
            {!stopped && <Track segment={reverse(shift(bypassLast, 8))} type="response" active={!!direct}
              packet={animate && !!direct} delay={2} outcome={outcome ?? undefined} />}
          </>}
        </g>
        <IsometricNode x={62} y={91} kind="caller" scale={1.12} />
        {gated && <IsometricNode x={240} y={91} kind="gateway" scale={1.12}
          state={outcome === "rejected" ? "wait" : undefined} />}
        <IsometricNode x={418} y={91} kind="server" scale={1.12}
          state={outcome === "exposed" ? "bad" : undefined} />
        {gated && <g className={`gk-boundary ${reachable ? "public" : "private"}`} transform="translate(300 146)">
          <circle r="11" />
          {reachable ? <path d="M-5 0h10m-3-3 3 3-3 3" /> : <path d="M-5-5 5 5m0-10-10 10" />}
        </g>}
      </svg>
      <div className="gk-scene-labels">
        <span><strong>{text.client}</strong><small>{text.clientRole}</small></span>
        {gated && <span><strong>{text.gatekeeper}</strong><small>{text.gatekeeperRole}</small></span>}
        <span className="gk-label-backend"><strong>{text.backend}</strong><small>{text.backendRole}</small></span>
      </div>
      <p className="gk-exposure">{text.exposure}: <b className={reachable ? "bad" : "good"}>
        {!gated ? text.exposed : reachable ? text.leftPublic : text.hidden}</b></p>
    </div>
  );
}
