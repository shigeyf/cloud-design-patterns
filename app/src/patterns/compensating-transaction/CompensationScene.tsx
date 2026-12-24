import { IsometricNode } from "../../simulation/IsometricNode";
import { steps, type Action, type CompensationConfig, type LaneState, type StepId } from "./model";

type Traffic = "success" | "failure" | "request-lost" | "reply-lost";

export function trafficFor(action: Action | null, config: CompensationConfig): Traffic | null {
  if (!action || action.kind === "idle") return null;
  if (action.kind === "forward") return action.ok ? "success" : "failure";
  if (action.result === "done") return "success";
  if (action.step === "flight") return config.fault === "lost" ? "reply-lost" : "request-lost";
  return "failure";
}

const positions: Record<StepId, number> = { flight: 65, hotel: 155, email: 245, car: 335 };
const route = (y: number, end = 270) => `M 120 200 H 165 V ${y} H ${end}`;
const returnRoute = (y: number, end = 120) => `M 270 ${y} H 165 V 200 H ${end}`;

export function CompensationScene({ state, config, step, reducedMotion }: {
  state: LaneState;
  config: CompensationConfig;
  step: number;
  reducedMotion: boolean;
}) {
  const action = state.last;
  const active = action && action.kind !== "idle" ? action.step : null;
  const traffic = trafficFor(action, config);
  const y = active ? positions[active] : 0;
  const requestPath = route(y, traffic === "request-lost" ? 215 : 270);
  const responsePath = traffic === "reply-lost" ? `M 270 ${y} H 215` : returnRoute(y);
  return (
    <svg className="ct-stage" viewBox="0 0 400 385" aria-hidden="true">
      {steps.map(service => (
        <path key={service} className={`ct-route${active === service ? " ct-route-active" : ""}`}
          d={route(positions[service])} />
      ))}
      <IsometricNode x={70} y={200} scale={1.15} kind="gateway" />
      {steps.map((service, index) => {
        const status = state.items[service].status;
        const tone = status === "failed" ? "bad" : status === "cancelled" || status === "corrected" ? "good" : undefined;
        return (
          <g key={service}>
            <IsometricNode x={320} y={positions[service]} scale={1.15}
              kind={service === "email" ? "queue" : "server"} state={tone} />
            <circle className="ct-number-bg" cx="369" cy={positions[service] - 25} r="12" />
            <text className="ct-number" x="369" y={positions[service] - 25}>{index + 1}</text>
          </g>
        );
      })}
      {active && traffic && (reducedMotion ? (
        <g className="ct-static-traffic">
          <circle className="ct-request" cx="200" cy={y} r="7" />
          {traffic !== "request-lost" && <circle className={`ct-response ${traffic === "failure" ? "ct-failure" : "ct-success"}`} cx="235" cy={y} r="7" />}
        </g>
      ) : (
        <g key={step}>
          <circle className="ct-request ct-request-moving" r="7" style={{ offsetPath: `path("${requestPath}")` }} />
          {traffic !== "request-lost" && (
            <circle className={`ct-response ct-response-moving ${traffic === "failure" ? "ct-failure" : "ct-success"}`} r="7"
              style={{ offsetPath: `path("${responsePath}")` }} />
          )}
        </g>
      ))}
    </svg>
  );
}
