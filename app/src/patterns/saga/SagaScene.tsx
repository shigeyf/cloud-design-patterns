import { IsometricNode } from "../../simulation/IsometricNode";
import { services, type Lane, type LaneState, type Mode, type ServiceId } from "./model";

const routes: Record<ServiceId, { request: string; response: string }> = {
  stock: {
    request: "M235 108 L48 196 L48 222",
    response: "M58 222 L58 202 L241 116",
  },
  payment: {
    request: "M259 117 L222 196 L222 222",
    response: "M232 222 L232 199 L269 121",
  },
  shipment: {
    request: "M296 109 L397 196 L397 222",
    response: "M407 222 L407 191 L304 103",
  },
};

const positions: Record<ServiceId, number> = { stock: 95, payment: 270, shipment: 445 };

export function SagaScene({ lane, mode, data, step, reducedMotion }: {
  lane: Lane; mode: Mode; data: LaneState; step: number; reducedMotion: boolean;
}) {
  const action = data.last?.phase === "idle" ? null : data.last;
  return (
    <svg className="sg-scene" viewBox="0 0 540 270" aria-hidden="true"
      data-request-flow={lane === "saga" ? "primary" : "baseline"}>
      <g className="sg-shadows">
        <ellipse cx="270" cy="111" rx="60" ry="19" />
        {services.map(service => <ellipse key={service} cx={positions[service]} cy="245" rx="60" ry="19" />)}
      </g>
      {services.map(service => (
        <g key={service} data-service={service} data-active={action?.service === service}>
          <path className="sg-rail sg-outbound" d={routes[service].request} />
          <path className="sg-rail sg-return" d={routes[service].response} />
          {action?.service === service && !reducedMotion && (
            <g key={step}>
              <g className="sg-packet sg-request" data-phase={action.phase}
                style={{ offsetPath: `path("${routes[service].request}")` }}>
                <circle r="10" /><circle className="sg-glint" cx="-3" cy="-3" r="2.5" />
              </g>
              <g className={`sg-packet sg-response ${action.ok ? "sg-success" : "sg-error"}`}
                style={{ offsetPath: `path("${routes[service].response}")` }}>
                <circle r="9" />
                <path d={action.ok ? "M-4 0l3 3 5-6" : "M-3-3l6 6m0-6-6 6"} />
              </g>
            </g>
          )}
        </g>
      ))}
      <IsometricNode x={270} y={90} scale={1.3}
        kind={lane === "saga" && mode === "choreography" ? "queue" : lane === "saga" ? "gateway" : "caller"} />
      {services.map(service => {
        const local = data.services[service];
        return <IsometricNode key={service} x={positions[service]} y={230} scale={1.3} kind="server"
          state={local === "failed" ? "bad" : local === "committed" ? "good" : local === "compensated" ? "wait" : undefined} />;
      })}
    </svg>
  );
}
