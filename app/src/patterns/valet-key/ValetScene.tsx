import { IsometricNode } from "../../simulation/IsometricNode";
import type { Lane, ValetEvent } from "./model";

type Route = "client-app" | "app-client" | "app-storage" | "storage-app" | "direct" | "direct-return";
type Packet = { route: Route; kind: "request" | "key" | "ok" | "denied"; delay: number };

const paths: Record<Route, string> = {
  "client-app": "M110 133 L191 92",
  "app-client": "M191 104 L110 145",
  "app-storage": "M289 92 L370 133",
  "storage-app": "M370 145 L289 104",
  direct: "M110 158 C180 202 300 202 370 158",
  "direct-return": "M370 168 C300 218 180 218 110 168",
};

function packets(event: ValetEvent | null, name: "without" | "with", lane: Lane): Packet[] {
  const packet = (route: Route, kind: Packet["kind"], delay = 0): Packet => ({ route, kind, delay });
  switch (event) {
    case "ask": return [packet("client-app", "request")];
    case "grant": return [packet("app-client", name === "with" ? "key" : "ok")];
    case "send":
      return name === "without"
        ? [packet("client-app", "request"), packet("app-storage", "request", 320),
          packet("storage-app", "ok", 640), packet("app-client", "ok", 960)]
        : [packet("direct", "request"), packet("direct-return", lane.outcome === "denied" ? "denied" : "ok", 320)];
    case "retry":
      return name === "with"
        ? [packet("client-app", "request"), packet("app-client", "key", 320),
          packet("direct", "request", 640), packet("direct-return", "ok", 960)]
        : [];
    case "other":
    case "read":
      return name === "with"
        ? [packet("direct", "request"), packet("direct-return", "denied", 320)]
        : [packet("client-app", "request"), packet("app-client", "denied", 320)];
    default: return [];
  }
}

export function ValetScene({ name, event, lane, step }: {
  name: "without" | "with"; event: ValetEvent | null; lane: Lane; step: number;
}) {
  const traffic = packets(event, name, lane);
  const active = (route: Route) => traffic.some(packet => packet.route === route);
  return (
    <svg className="vk-scene" viewBox="0 0 480 220" aria-hidden="true" data-event={event ?? "ready"} data-outcome={lane.outcome ?? "idle"}>
      <ellipse className="vk-shadow" cx="65" cy="155" rx="50" ry="15" />
      <ellipse className="vk-shadow" cx="240" cy="100" rx="50" ry="15" />
      <ellipse className="vk-shadow" cx="415" cy="155" rx="50" ry="15" />
      {(["client-app", "app-client", "app-storage", "storage-app"] as const).map(route => (
        <path key={route} d={paths[route]} className={`vk-rail${active(route) ? " active" : ""}${route === "app-client" || route === "storage-app" ? " response" : ""}`} />
      ))}
      {name === "with" && (["direct", "direct-return"] as const).map(route => (
        <path key={route} d={paths[route]} className={`vk-rail vk-direct-rail${route === "direct-return" ? " response" : ""}${active(route) ? " active" : ""}`} />
      ))}
      <path className="vk-arrows" d="M143 106l10 5-2 10 M157 118l-10-5 2-10 M319 106l10 5-2 10 M333 118l-10-5 2-10" />
      {name === "with" && <path className="vk-arrows" d="M231 185l9 5-9 5 M249 199l-9 5 9 5" />}
      <IsometricNode x={65} y={145} kind="caller" scale={1.12} />
      <IsometricNode x={240} y={90} kind="gateway" scale={1.12} />
      <IsometricNode x={415} y={145} kind="server" scale={1.12}
        state={event && lane.outcome === "denied" && name === "with" ? "bad" : undefined} />
      <g key={step}>
        {traffic.map((packet, index) => (
          <g key={index} className={`vk-packet ${packet.kind}`} data-route={packet.route} data-kind={packet.kind}
            style={{ offsetPath: `path("${paths[packet.route]}")`, animationDelay: `${packet.delay}ms` }}>
            <circle r="8" />
            {packet.kind === "request" && <circle className="vk-glint" cx="-2.5" cy="-2.5" r="2" />}
            {packet.kind === "key" && <path d="M-4 0a2.5 2.5 0 1 1 5 0a2.5 2.5 0 0 1-5 0 M1 0h5m-2 0v3" />}
            {packet.kind === "ok" && <path d="M-4 0l3 3 5-6" />}
            {packet.kind === "denied" && <path d="M-3-3l6 6m0-6-6 6" />}
          </g>
        ))}
      </g>
    </svg>
  );
}
