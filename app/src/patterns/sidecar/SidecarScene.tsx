import { IsometricNode } from "../../simulation/IsometricNode";
import type { SidecarCopy } from "./copy";
import type { AppView, Lane, SidecarScenario, Tick } from "./model";

export function SidecarScene({ lane, scenario, step, view, tick, text }: {
  lane: Lane;
  scenario: SidecarScenario;
  step: number;
  view: AppView;
  tick?: Tick;
  text: SidecarCopy;
}) {
  const helperState = view.helper === "failed" ? "bad"
    : view.helper === "leaking" || view.helper === "restarting" ? "wait"
    : view.helper === "ok" ? "good" : undefined;

  return (
    <figure className="sidecar-scene">
      <svg viewBox="0 0 440 160" aria-hidden="true" focusable="false" data-lane={lane}>
        <rect className="sidecar-boundary" data-lane={lane} x="122" y="12" width="188" height="112" rx="12" />
        <text className="sidecar-boundary-label" x="216" y="27" textAnchor="middle">
          {lane === "library" ? text.process : text.replicaShort}
        </text>
        <path className="sidecar-request-route" d="M75 77 H139" />
        <path className="sidecar-response-route" d="M139 92 H75" />
        <path className="sidecar-telemetry-route" data-available={view.helper !== "absent"} d="M207 84 H235 M305 84 H355" />
        <path className="sidecar-route-arrow" d="M130 73 l7 4 -7 4 M84 88 l-7 4 7 4 M226 80 l7 4 -7 4 M346 80 l7 4 -7 4" />
        <IsometricNode x={42} y={84} kind="caller" scale={1.05} />
        <IsometricNode x={173} y={84} kind="server" scale={1.05} state={view.running ? "good" : "bad"} />
        <g className="sidecar-helper-node" data-helper={view.helper}>
          <IsometricNode x={270} y={84} kind="gateway" scale={1.05} state={helperState} />
        </g>
        <IsometricNode x={390} y={84} kind="server" scale={1.05} />
        <g key={`${scenario}-${step}`} className="sidecar-events">
          {tick && <>
            <circle className="sidecar-packet sidecar-request-packet" data-event="request" cx="75" cy="77" r="5" />
            <circle className="sidecar-packet sidecar-response-packet" data-event="response"
              data-outcome={tick.served ? "served" : "failed"} cx="139" cy="92" r="5" />
            {tick.shipped && <>
              <circle className="sidecar-packet sidecar-telemetry-first" data-event="telemetry" cx="207" cy="84" r="4" />
              <circle className="sidecar-packet sidecar-telemetry-last" data-event="telemetry" cx="305" cy="84" r="4" />
            </>}
          </>}
        </g>
        <text className="sidecar-node-label" x="42" y="135" textAnchor="middle">{text.client}</text>
        <text className="sidecar-node-label" x="173" y="135" textAnchor="middle">{text.sceneApp}</text>
        <text className="sidecar-node-label" x="270" y="135" textAnchor="middle">{text.sceneHelper}</text>
        <text className="sidecar-node-label" x="390" y="135" textAnchor="middle">{text.collector}</text>
      </svg>
      <figcaption>{text.flowNote}</figcaption>
    </figure>
  );
}
