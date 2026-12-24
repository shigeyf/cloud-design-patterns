import type { CSSProperties } from "react";
import type { RetryAttempt } from "./model";

type Point = readonly [x: number, y: number];

const caller = [74, 119] as const;
const proxy = [222, 95] as const;
const backend = [370, 119] as const;

function Block({ u, v, z, width, depth, height }: {
  u: number;
  v: number;
  z: number;
  width: number;
  depth: number;
  height: number;
}) {
  // The ground-plane axes slope in opposite directions; height lifts the top face.
  const project = (x: number, y: number): Point => [x - y, (x + y) / 2 - z - height];
  const lower = ([x, y]: Point): Point => [x, y + height];
  const back = project(u, v);
  const right = project(u + width, v);
  const front = project(u + width, v + depth);
  const left = project(u, v + depth);

  return (
    <g className="retry-solid">
      <polygon className="retry-face-front" points={[left, front, lower(front), lower(left)].join(" ")} />
      <polygon className="retry-face-side" points={[front, right, lower(right), lower(front)].join(" ")} />
      <polygon className="retry-face-top" points={[back, right, front, left].join(" ")} />
    </g>
  );
}

function Platform() {
  return (
    <g className="retry-platform">
      <ellipse cx="0" cy="12" rx="53" ry="24" className="retry-platform-shadow" />
      <Block u={-27} v={-27} z={0} width={54} depth={54} height={6} />
      <Block u={-24} v={-24} z={6} width={48} depth={48} height={3} />
    </g>
  );
}

function Caller() {
  return (
    <g transform={`translate(${caller.join(" ")})`} className="retry-hardware retry-client">
      <Platform />
      <Block u={-5} v={-18} z={9} width={10} depth={16} height={11} />
      <Block u={-22} v={-20} z={20} width={44} depth={7} height={36} />
      <g transform="matrix(1 .5 0 1 -9 -73.5)">
        <rect x="3" y="3" width="38" height="27" rx="2" className="retry-device-panel" />
        <path d="M11 10l6 5-6 5m10 0h8" className="retry-device-mark" />
        <circle cx="22" cy="33" r="1.2" className="retry-device-panel" />
      </g>
      <Block u={-20} v={5} z={9} width={40} depth={16} height={3} />
      <path d="M-25 -18l30 15m-35 -12 30 15" className="retry-device-vents" />
    </g>
  );
}

function Proxy() {
  return (
    <g transform={`translate(${proxy.join(" ")})`} className="retry-hardware retry-gateway">
      <Platform />
      <Block u={-22} v={-21} z={9} width={44} depth={42} height={10} />
      <Block u={-19} v={-18} z={19} width={38} depth={36} height={25} />
      <g transform="matrix(1 .5 -1 .5 -1 -62.5)">
        <rect x="5" y="5" width="28" height="26" rx="3" className="retry-device-panel" />
        <path d="M10 15h17l-4-4m4 4-4 4m5 3H11l4 4m-4-4 4-4" className="retry-device-mark" />
      </g>
      <g transform="matrix(1 .5 0 1 -37 -44.5)">
        <rect x="5" y="7" width="28" height="10" rx="2" className="retry-device-panel" />
        <path d="M10 12h3m5 0h3m5 0h3" className="retry-device-mark" />
      </g>
    </g>
  );
}

function Backend() {
  return (
    <g transform={`translate(${backend.join(" ")})`} className="retry-hardware retry-server">
      <Platform />
      {[9, 22, 35].map(z => (
        <g key={z}>
          <Block u={-20} v={-17} z={z} width={40} depth={34} height={13} />
          <g transform={`matrix(1 .5 0 1 -37 ${-14.5 - z})`}>
            <rect x="4" y="3" width="32" height="7" rx="2" className="retry-device-panel" />
            <circle cx="9" cy="6.5" r="1.3" className="retry-device-led" />
            <path d="M17 6.5h14" className="retry-device-mark" />
          </g>
        </g>
      ))}
      <path d="M6 -59l15 7.5m-20 -5 15 7.5m-20 -5 15 7.5" className="retry-device-vents" />
    </g>
  );
}

function Link({ from, to, request, response, requestHop = 0, responseHop, onResponseEnd }: {
  from: Point;
  to: Point;
  request?: number;
  response?: RetryAttempt;
  requestHop?: number;
  responseHop: number;
  onResponseEnd?: () => void;
}) {
  const port = 47;
  const dx = to[0] - from[0] - 2 * port;
  const dy = to[1] - from[1];
  const length = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx) * 180 / Math.PI;
  return (
    <g transform={`translate(${from[0] + port} ${from[1]}) rotate(${angle})`}>
      <line className="retry-link-request" x2={length} y1="-7" y2="-7" />
      <line className="retry-link-response" x2={length} y1="7" y2="7" />
      <path className="retry-link-arrows" transform={`translate(${length / 2} 0)`} d="M-4-10l4 3-4 3m4 8-4 3 4 3" />
      <g style={{ "--retry-travel": `${length}px` } as CSSProperties}>
        {request !== undefined && (
          <g key={`request-${request}`} className="retry-packet" style={{ animationDelay: `calc(${requestHop} * var(--retry-hop))` }}>
            <circle className="retry-request-orb" cy="-7" r="10.5" />
            <circle className="retry-request-glint" cx="-3" cy="-11" r="2.8" />
          </g>
        )}
        {response && (
          <g key={`response-${response.time}`} className="retry-packet retry-return-packet"
            data-outcome={response.outcome} style={{ animationDelay: `calc(${responseHop} * var(--retry-hop))` }}
            onAnimationEnd={onResponseEnd}>
            <circle cy="7" r="9" />
            <path className="retry-packet-mark" d={response.outcome === "success" ? "M-4 7l3 3 5-6" : "M-3 4l6 6m0-6-6 6"} />
          </g>
        )}
      </g>
    </g>
  );
}

export function RetryScene({ viaProxy, step, inFlight, last, response, labels, onSettled }: {
  viaProxy: boolean;
  step: number;
  inFlight: boolean;
  last?: RetryAttempt;
  response?: RetryAttempt;
  labels: { caller: string; noCallerRetry: string; proxy: readonly [string, string]; backend: string };
  onSettled: () => void;
}) {
  const first = step === 1;
  return (
    <div className="retry-scene">
      <svg className="retry-stage" viewBox="0 0 444 156" aria-hidden="true">
        <Link from={caller} to={viaProxy ? proxy : backend}
          request={inFlight && first ? step : undefined} response={inFlight ? response : undefined}
          responseHop={viaProxy ? (first ? 3 : 2) : 1} onResponseEnd={onSettled} />
        {viaProxy && <Link from={proxy} to={backend}
          request={inFlight ? step : undefined} response={inFlight ? last : undefined}
          requestHop={first ? 1 : 0} responseHop={first ? 2 : 1} onResponseEnd={response ? undefined : onSettled} />}
        <Caller />
        {viaProxy && <Proxy />}
        <Backend />
      </svg>
      <div className="retry-scene-labels">
        <span><strong>{labels.caller}</strong><small>{labels.noCallerRetry}</small></span>
        {viaProxy && <strong>{labels.proxy[0]}<wbr />{labels.proxy[1]}</strong>}
        <strong className="retry-scene-backend">{labels.backend} API</strong>
      </div>
    </div>
  );
}
