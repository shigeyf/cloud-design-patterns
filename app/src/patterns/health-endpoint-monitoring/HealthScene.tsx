import type { CSSProperties } from "react";
import { IsometricNode } from "../../simulation/IsometricNode";
import type { HealthCopy } from "./copy";
import type { HealthConfig, Lane, ProbeKind } from "./model";

const names = ["A", "B"] as const;
const trafficIn = "M120 180 H185";
const trafficRoutes = ["M282 174 H315 V96 H442", "M282 174 H315 V260 H442"] as const;
const probeRoutes = ["M282 190 H330 V110 H442", "M282 190 H330 V274 H442"] as const;

function Packet({ path, type, outcome }: { path: string; type: "traffic" | "probe" | "response"; outcome?: string }) {
  return (
    <g className={`hem-packet hem-packet-${type}`} data-packet={type} data-outcome={outcome}
      style={{ offsetPath: `path('${path}')` } as CSSProperties}>
      <circle r={type === "traffic" ? 6 : 8} />
      {type !== "traffic" && <path d={type === "probe" ? "M-3 0h6M0-3v6" : outcome === "200" ? "M-4 0l3 3 5-6" : "M-3-3l6 6m0-6-6 6"} />}
    </g>
  );
}

export function HealthScene({ kind, lane, step, config, text }: {
  kind: ProbeKind; lane: Lane; step: number; config: HealthConfig; text: HealthCopy;
}) {
  return (
    <>
      <svg className="diagram hem-diagram" viewBox="0 0 600 350" aria-hidden="true" data-request-flow={kind === "deep" ? "primary" : "baseline"}>
        <path className="hem-traffic-route" d={trafficIn} />
        {lane.instances.map((instance, index) => (
          <g key={index}>
            <path className={`hem-traffic-route${instance.inRotation ? "" : " hem-route-out"}`} d={trafficRoutes[index]} />
            <path className="hem-probe-route" d={probeRoutes[index]} />
          </g>
        ))}
        <IsometricNode x={72} y={180} kind="caller" scale={1.12} />
        <IsometricNode x={235} y={180} kind="gateway" scale={1.12} />
        {lane.instances.map((instance, index) => (
          <IsometricNode key={index} x={490} y={index === 0 ? 103 : 267} kind="server" scale={1.12}
            state={instance.failing ? "bad" : "good"} />
        ))}
        <text x="72" y="227" textAnchor="middle">{text.users}</text>
        <text x="235" y="227" textAnchor="middle">
          <tspan x="235">{text.balancer[0]}</tspan>
          <tspan x="235" dy="18">{text.balancer[1]}</tspan>
        </text>
        {lane.instances.map((instance, index) => (
          <g key={index} className="hem-instance-label" data-instance={names[index]} data-rotation={instance.inRotation ? "in" : "out"}>
            <text x="490" y={index === 0 ? 147 : 311} textAnchor="middle">{text.instance(names[index])} · {text.rotation[instance.inRotation ? 0 : 1]}</text>
            <text className="hem-scene-caption" x="490" y={index === 0 ? 166 : 330} textAnchor="middle">
              {text.conditions[instance.failing ? config.scenario : "healthy"]}
              <tspan x="490" dy="16">{step ? text.probe(kind, instance.probe) : text.probePending}</tspan>
            </text>
          </g>
        ))}
        {step > 0 && <g key={step}>
          <Packet path={trafficIn} type="traffic" />
          {lane.instances.map((instance, index) => (
            <g key={index}>
              {instance.routed > 0 && <Packet path={trafficRoutes[index]} type="traffic" outcome={instance.errors > 0 ? "error" : "success"} />}
              <Packet path={probeRoutes[index]} type="probe" />
              {instance.probe !== "timeout" && <Packet path={probeRoutes[index]} type="response" outcome={instance.probe} />}
            </g>
          ))}
        </g>}
      </svg>
      <p className="hem-legend"><span className="hem-legend-traffic">● {text.trafficLegend}</span><span className="hem-legend-probe">✚ {text.probeLegend}</span><span className="hem-legend-response">✓ / × {text.responseLegend}</span></p>
    </>
  );
}
