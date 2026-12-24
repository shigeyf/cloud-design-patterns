import { FlowParticles, routePath } from "../../simulation/FlowParticles";
import { IsometricNode } from "../../simulation/IsometricNode";
import type { SidecarCopy } from "./copy";
import type { AppView, Lane, SidecarScenario, Tick } from "./model";

const request = [[75, 77], [139, 77]] as const;
const response = [[75, 92], [139, 92]] as const;
const telemetry = [[[207, 84], [235, 84]], [[305, 84], [355, 84]]] as const;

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
        <path className="sidecar-request-route" d={routePath(request)} />
        <path className="sidecar-response-route" d={routePath(response)} />
        <path className="sidecar-telemetry-route" data-available={view.helper !== "absent"} d={telemetry.map(routePath).join(" ")} />
        <path className="sidecar-route-arrow" d="M130 73 l7 4 -7 4 M84 88 l-7 4 7 4 M226 80 l7 4 -7 4 M346 80 l7 4 -7 4" />
        <IsometricNode x={42} y={84} kind="caller" scale={1.05} />
        <IsometricNode x={173} y={84} kind="server" scale={1.05} state={view.running ? "good" : "bad"} />
        <g className="sidecar-helper-node" data-helper={view.helper}>
          <IsometricNode x={270} y={84} kind="gateway" scale={1.05} state={helperState} />
        </g>
        <IsometricNode x={390} y={84} kind="server" scale={1.05} />
        <g key={`${scenario}-${step}`} className="sidecar-events">
          {tick && <>
            <g data-event="request"><FlowParticles points={request} tone="wait" className="sidecar-packet sidecar-request-packet"
              radius={5} timing={{ duration: 650, stagger: 0 }} /></g>
            <g data-event="response" data-outcome={tick.served ? "served" : "failed"}>
              <FlowParticles points={response} direction="response" tone={tick.served ? "good" : "bad"} className="sidecar-packet sidecar-response-packet"
                radius={5} timing={{ duration: 650, delay: 700, stagger: 0 }} />
            </g>
            {tick.shipped && <>
              <g data-event="telemetry"><FlowParticles points={telemetry[0]} tone="wait" className="sidecar-packet sidecar-telemetry-first"
                radius={4} timing={{ duration: 400, delay: 700, stagger: 0 }} /></g>
              <g data-event="telemetry"><FlowParticles points={telemetry[1]} tone="wait" className="sidecar-packet sidecar-telemetry-last"
                radius={4} timing={{ duration: 500, delay: 1100, stagger: 0 }} /></g>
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
