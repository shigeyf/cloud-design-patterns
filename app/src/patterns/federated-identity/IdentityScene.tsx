import type { CSSProperties } from "react";
import { IsometricNode } from "../../simulation/IsometricNode";
import type { FederatedCopy } from "./copy";
import type { FederatedEvent, Lane } from "./model";

type Endpoint = "user" | "idp" | "app";
type Segment = { from: Endpoint; to: Endpoint; kind: "request" | "response"; denied?: boolean };
type Point = readonly [number, number];

/** Issued tokens can reach an app directly; only a new sign-in visits the provider. */
export function identityRoute(federated: boolean, event: FederatedEvent | null, lane: Lane): Segment[] {
  if (!event || (event.kind !== "open" && event.kind !== "return")) return [];
  const request = (from: Endpoint, to: Endpoint): Segment => ({ from, to, kind: "request" });
  const response = (from: Endpoint, to: Endpoint, denied = false): Segment => ({ from, to, kind: "response", denied });
  if (federated && event.kind === "open") {
    return [request("user", "idp"), response("idp", "user"), request("user", "app"), response("app", "user")];
  }
  if (federated && event.kind === "return" && lane.outcome === "denied") {
    return [request("user", "app"), response("app", "user", true), request("user", "idp"), response("idp", "user", true)];
  }
  return [request("user", "app"), response("app", "user", lane.outcome === "denied")];
}

function Rail({ points, active, response }: { points: readonly Point[]; active?: boolean; response?: boolean }) {
  const [from, to] = points.length === 4 ? [points[1], points[2]] : [points[0], points[1]];
  const angle = Math.atan2(to[1] - from[1], to[0] - from[0]) * 180 / Math.PI;
  return <g>
    <polyline className={`fi-rail${active ? " fi-rail-active" : ""}${response ? " fi-rail-response" : ""}`}
      points={points.map(point => point.join(",")).join(" ")} />
    {active && <path className="fi-route-arrow" transform={`translate(${from[0] * .38 + to[0] * .62} ${from[1] * .38 + to[1] * .62}) rotate(${angle})`} d="M-5-4L0 0l-5 4" />}
  </g>;
}

function Packet({ points, segment, index }: { points: readonly Point[]; segment: Segment; index: number }) {
  const [from, first, second, to] = points;
  const motion = {
    "--fi-x1": `${first[0] - from[0]}px`, "--fi-y1": `${first[1] - from[1]}px`,
    "--fi-x2": `${second[0] - from[0]}px`, "--fi-y2": `${second[1] - from[1]}px`,
    "--fi-dx": `${to[0] - from[0]}px`,
    "--fi-dy": `${to[1] - from[1]}px`,
    animationDelay: `${index * 320}ms`,
  } as CSSProperties;
  return (
    <g transform={`translate(${from[0]} ${from[1]})`}>
      <g className="fi-packet" data-kind={segment.kind} data-denied={segment.denied || undefined} style={motion}>
        <circle r="7" />
        {segment.kind === "response" && <path d={segment.denied ? "M-3-3l6 6m0-6-6 6" : "M-3 0l2 3 5-6"} />}
      </g>
    </g>
  );
}

export function IdentityScene({ federated, event, lane, step, text, reducedMotion }: {
  federated: boolean; event: FederatedEvent | null; lane: Lane; step: number; text: FederatedCopy; reducedMotion: boolean;
}) {
  const user: Point = [57, 134];
  const idp: Point = [235, 134];
  const appPoints: Point[] = lane.sessions.map((_, index) => [430, 69 + index * 64]);
  const target = event && (event.kind === "open" || event.kind === "return") ? event.app : null;
  const route = identityRoute(federated, event, lane);
  const point = (endpoint: Endpoint): Point => endpoint === "user" ? user : endpoint === "idp" ? idp : appPoints[target!];
  const pointsFor = (segment: Segment): Point[] => {
    const from = point(segment.from);
    const to = point(segment.to);
    if (federated && ((segment.from === "user" && segment.to === "app") || (segment.from === "app" && segment.to === "user"))) {
      const points: Point[] = [user, [115, 20], [340, 20], point("app")];
      return segment.from === "user" ? points : points.reverse();
    }
    return [from, [from[0] + (to[0] - from[0]) / 3, from[1] + (to[1] - from[1]) / 3],
      [from[0] + 2 * (to[0] - from[0]) / 3, from[1] + 2 * (to[1] - from[1]) / 3], to];
  };

  return (
    <div className="fi-scene" aria-hidden="true">
      <svg viewBox="0 0 510 244" className="fi-stage" focusable="false">
        {federated && <Rail points={[user, idp]} />}
        {appPoints.map((app, index) => <Rail key={index} points={[federated ? idp : user, app]} />)}
        {route.map((segment, index) => (
          <Rail key={`${step}-${index}`} points={pointsFor(segment)} active response={segment.kind === "response"} />
        ))}
        <IsometricNode x={user[0]} y={user[1]} kind="caller" scale={1.05} />
        {federated && <IsometricNode x={idp[0]} y={idp[1]} kind="gateway" scale={1.05}
          state={lane.userEnabled ? undefined : "bad"} />}
        {appPoints.map((app, index) => (
          <g key={index} className="fi-scene-app" data-target={target === index || undefined}>
            <IsometricNode x={app[0]} y={app[1]} kind="server" scale={.85}
              state={!federated && !lane.accounts[index] ? "bad" : undefined} />
            <text className="fi-app-label" x="504" y={app[1] + 4}>{text.appName(index)}</text>
          </g>
        ))}
        <text className="fi-scene-label" x={user[0]} y="181">{text.user}</text>
        {federated && <text className="fi-scene-label" x={idp[0]} y="181">{text.idp}</text>}
        {!reducedMotion && route.map((segment, index) => (
          <Packet key={`${step}-${index}`} points={pointsFor(segment)} segment={segment} index={index} />
        ))}
      </svg>
    </div>
  );
}
