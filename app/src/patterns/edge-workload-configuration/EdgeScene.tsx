import { IsometricBlock, IsometricNode } from "../../simulation/IsometricNode";
import type { EdgeEvent, Lane } from "./model";

type LaneName = "without" | "with";

export function EdgeScene({ lane, name, event, step, reducedMotion }: {
  lane: Lane; name: LaneName; event: EdgeEvent | null; step: number; reducedMotion: boolean;
}) {
  const failedFetch = name === "without" && (event === "reboot" || event === "work");
  const fetch = event === "online" || event === "sync" || (event === "up" && name === "without");
  const response = event === "online" || event === "sync" || (event === "up" && name === "without");
  const report = name === "with" && (event === "online" || event === "sync");
  const localWork = name === "with" && (event === "work" || event === "reboot");

  return (
    <svg className="ewc-stage" viewBox="0 0 440 165" aria-hidden="true"
      data-link={lane.link ? "up" : "down"} data-event={event ?? "idle"}>
      <path className="ewc-ground" d="M12 128 220 24 428 128 220 164Z" />
      <path className="ewc-grid" d="M64 102 272 154M116 76 324 128M168 50 376 102M64 154 272 50M116 164 324 60M168 164 376 86" />
      <g className={`ewc-routes${lane.link ? "" : " is-down"}`}>
        <path className="ewc-request-route" d="M288 110H152" />
        <path className="ewc-response-route" d="M152 128H288" />
        <path className="ewc-arrows" d="m222 106-6 4 6 4m-4 10 6 4-6 4" />
      </g>
      {!lane.link && <g className="ewc-disconnect">
        <circle cx="220" cy="119" r="13" />
        <path d="m215 114 10 10m0-10-10 10" />
      </g>}
      {!reducedMotion && <g key={step}>
        {fetch && <g className="ewc-packet ewc-fetch" data-traffic="fetch">
          <circle r="8" /><circle className="ewc-glint" cx="-2.5" cy="-2.5" r="2" />
        </g>}
        {response && <g className="ewc-packet ewc-response" data-traffic="configuration">
          <circle r="8" /><path d="m-4 0 3 3 5-6" />
        </g>}
        {report && <g className="ewc-packet ewc-report" data-traffic="report">
          <circle r="7" /><path d="M-3 0h6M0-3v6" />
        </g>}
        {failedFetch && <g className="ewc-packet ewc-failed-fetch" data-traffic="blocked">
          <circle r="8" /><path d="m-3-3 6 6m0-6-6 6" />
        </g>}
      </g>}
      <IsometricNode x={83} y={128} kind="server" scale={1.4} />
      <IsometricNode x={350} y={128} kind="gateway" scale={1.4}
        state={lane.running ? "good" : event ? "bad" : undefined} />
      {name === "with" && <g transform="translate(382 119)" className={`ewc-storage${lane.localCopy ? " stored" : ""}`}>
        <IsometricBlock u={-8} v={-8} z={0} width={16} depth={16} height={12} />
        {lane.localCopy && <text x="0" y="-6" textAnchor="middle">v{lane.applied}</text>}
      </g>}
      {localWork && !reducedMotion && <circle className="ewc-local-pulse" cx="350" cy="91" r="11" data-traffic="local-work" />}
    </svg>
  );
}
