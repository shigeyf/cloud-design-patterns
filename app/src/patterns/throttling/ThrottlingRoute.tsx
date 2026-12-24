import type { CSSProperties } from "react";
import { IsometricBlock, IsometricNode } from "../../simulation/IsometricNode";

type RouteLabels = {
  caller: string;
  passThrough: string;
  admission: readonly [string, string];
  admitted: string;
  backend: string;
  rejectPath: string;
  requests: (count: number) => string;
};

function PacketDots({ count }: { count: number }) {
  if (count === 0) return null;
  const columns = Math.min(5, count);
  const rows = Math.ceil(count / columns);
  return (
    <g className="throttling-packet-dots">
      {Array.from({ length: count }, (_, index) => {
        const row = Math.floor(index / columns);
        const rowSize = Math.min(columns, count - row * columns);
        return <circle key={index} cx={(index % columns - (rowSize - 1) / 2) * 7}
          cy={(row - (rows - 1) / 2) * 7} r="2.8" />;
      })}
    </g>
  );
}

type Point = readonly [number, number];

function Track({ from: [x, y], to: [endX, endY], count, duration = 680, delayed, rejected, returning, active, onArrival }: {
  from: Point;
  to: Point;
  count: number;
  duration?: number;
  delayed?: boolean;
  rejected?: boolean;
  returning?: boolean;
  active?: boolean;
  onArrival?: () => void;
}) {
  const length = Math.hypot(endX - x, endY - y);
  const angle = Math.atan2(endY - y, endX - x) * 180 / Math.PI;
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`}>
      <g className={returning ? "throttling-response-track" : rejected ? "throttling-reject-track" : "throttling-track"}
        data-active={active}>
        <line x2={length} />
        <path transform={`translate(${length / 2} 0)`} d="m-4-4 4 4-4 4" />
      </g>
      {count > 0 && (
        <g className="throttling-packets" data-delayed={delayed} data-rejected={rejected} data-returning={returning}
          style={{ "--packet-travel": `${length}px`, "--packet-time": `${duration}ms` } as CSSProperties}
          onAnimationEnd={onArrival}>
          <PacketDots count={count} />
        </g>
      )}
    </g>
  );
}

export function ThrottlingRoute({ labels, offered, forwarded, rejected, retryAfter, arrived, backendState, onArrival }: {
  labels: RouteLabels;
  offered: number;
  forwarded: number;
  rejected?: number;
  retryAfter?: number;
  arrived: boolean;
  backendState?: "wait" | "good";
  onArrival?: () => void;
}) {
  const guarded = rejected !== undefined;
  const blocked = arrived ? rejected ?? 0 : 0;
  const inFlight = arrived ? 0 : offered;
  const retryHeader = retryAfter !== undefined ? `Retry-After: ${retryAfter}` : undefined;
  const rejectedCount = `${labels.requests(blocked)}${blocked > 0 ? " · 429" : ""}`;
  const description = [
    `${labels.caller}: ${labels.requests(offered)}`,
    guarded ? labels.admission.join("") : labels.passThrough,
    ...(guarded ? [`${labels.admitted}: ${forwarded}`] : []),
    labels.backend,
    ...(guarded ? [`${labels.rejectPath}: ${rejectedCount}`] : []),
    ...(arrived && retryHeader ? [`HTTP 429 · ${retryHeader}`] : []),
  ].join(". ");
  return (
    <svg className="throttling-route" viewBox="-4 0 308 168" role="img" aria-label={description}>
      <g className="throttling-shadows">
        <ellipse cx="43" cy="92" rx="40" ry="17" />
        {guarded && <ellipse cx="150" cy="80" rx="40" ry="17" />}
        <ellipse cx="257" cy="92" rx="40" ry="17" />
        {guarded && <ellipse cx="129" cy="142" rx="24" ry="10" />}
      </g>
      {guarded ? <>
        <Track from={[77, 80]} to={[116, 68]} count={inFlight} />
        <Track from={[184, 68]} to={[223, 80]} count={arrived ? 0 : forwarded} delayed onArrival={onArrival} />
        <Track from={[150, 88]} to={[132, 124]} count={arrived ? 0 : rejected} delayed rejected active={blocked > 0} />
        <Track from={[119, 80]} to={[74, 89]} count={arrived ? 0 : rejected} delayed rejected returning
          active={rejected > 0} />
      </> : <Track from={[77, 80]} to={[223, 80]} count={inFlight} duration={1360} />}
      <IsometricNode x={43} y={84} kind="caller" scale={.9} />
      {guarded && <IsometricNode x={150} y={72} kind="gateway" scale={.9}
        state={blocked > 0 ? "bad" : arrived && forwarded > 0 ? "good" : undefined} />}
      <IsometricNode x={257} y={84} kind="server" scale={.9} state={backendState} />
      <g className="throttling-route-labels" textAnchor="middle">
        <text x="43" y="16">{labels.caller}</text>
        <text className="throttling-route-detail" x="43" y="116">{labels.requests(offered)}</text>
        <text x="298" y="16" textAnchor="end">{labels.backend}</text>
        {guarded ? <text className="throttling-route-boundary" x="150" y="14">
          <tspan x="150">{labels.admission[0]}</tspan>
          <tspan x="150" dy="12">{labels.admission[1]}</tspan>
        </text>
          : <text className="throttling-route-detail" x="150" y="103">{labels.passThrough}</text>}
      </g>
      {retryHeader && (
        <g className="throttling-response-label" data-arrived={arrived} textAnchor="middle">
          <text x="54" y="139">HTTP 429</text>
          <text x="54" y="155">{retryHeader}</text>
        </g>
      )}
      {guarded && (
        <g className="throttling-stop" data-active={blocked > 0}>
          <g transform="translate(129 137) scale(.8)">
            <IsometricBlock u={-14} v={-14} z={0} width={28} depth={28} height={8} />
            <circle className="throttling-stop-marker" cy="-14" r="10" />
            <path className="throttling-stop-cross" d="m-4-18 8 8m0-8-8 8" />
          </g>
          <text x="155" y="131">{labels.rejectPath}</text>
          <text className="throttling-route-detail" x="155" y="146">{rejectedCount}</text>
          <g transform="translate(170 158)"><PacketDots count={blocked} /></g>
        </g>
      )}
      {guarded && <text className="throttling-route-detail" x="251" y="116" textAnchor="middle">
        {labels.admitted}: {forwarded}
      </text>}
    </svg>
  );
}
