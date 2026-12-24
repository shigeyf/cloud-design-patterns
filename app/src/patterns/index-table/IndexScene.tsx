import type { CSSProperties } from "react";
import { IsometricNode } from "../../simulation/IsometricNode";
import { indexTraffic } from "./model";
import type { IndexTableState } from "./model";

type Lane = "direct" | "guarded";
type Route = "index" | "data" | "maintenance";

const routes: Record<Route, string> = {
  index: "M111 126 L190 86 L289 86",
  data: "M111 126 L190 190 L289 190",
  maintenance: "M381 190 L409 176 L409 100 L381 86",
};
const returnRoutes: Record<"index" | "data", string> = {
  index: "M289 86 L190 86 L111 126",
  data: "M289 190 L190 190 L111 126",
};

export function IndexScene({ state, lane, reducedMotion }: {
  state: IndexTableState; lane: Lane; reducedMotion: boolean;
}) {
  const guarded = lane === "guarded";
  const outcome = state.last?.[lane];
  const traffic = indexTraffic(state, lane);
  return (
    <svg className="ix-stage" viewBox="0 0 430 220" aria-hidden="true" focusable="false"
      data-request-flow={guarded ? "primary" : "baseline"}>
      <path className="ix-ground-edge" d="M5 132 165 212H265L425 132V138L265 218H165L5 138Z" />
      <path className="ix-ground" d="M5 132 165 52H265L425 132 265 212H165Z" />
      <path className="ix-rail" d={routes.data} />
      {guarded && <>
        <path className="ix-rail" d={routes.index} />
        <path className="ix-rail ix-maintenance-rail" d={routes.maintenance} />
      </>}
      <IsometricNode x={65} y={126} kind="caller" scale={1.05} />
      {guarded && <IsometricNode x={335} y={86} kind="server" scale={1.05}
        state={outcome?.kind === "query" && outcome.stale ? "bad" : state.pending.length ? "wait" : undefined} />}
      <IsometricNode x={335} y={190} kind="server" scale={1.05} state={outcome ? "good" : undefined} />
      {!reducedMotion && <g key={state.step}>
        {traffic.map((packet, index) => {
          const route = packet.returning && packet.route !== "maintenance" ? returnRoutes[packet.route] : routes[packet.route];
          return <g key={index} className="ix-packet" data-kind={packet.returning ? "response" : packet.route === "maintenance" ? "maintenance" : "request"}
            data-stale={packet.stale || undefined}
            style={{ offsetPath: `path('${route}')`, animationDelay: `${packet.stage * 400}ms` } satisfies CSSProperties}>
            <circle r="7" />
            {packet.returning ? <path d="M-3 0l2 2 4-4" /> : <circle className="ix-glint" cx="-2" cy="-2" r="2" />}
          </g>;
        })}
      </g>}
    </svg>
  );
}
