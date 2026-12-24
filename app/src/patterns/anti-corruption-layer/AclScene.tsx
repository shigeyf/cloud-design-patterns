import { IsometricNode } from "../../simulation/IsometricNode";
import type { AclCopy } from "./copy";
import { phaseAt, type LaneOutcome } from "./model";

type Packet = { path: string; format: "domain" | "legacy"; delay: number; segment: string };
const hop = 600;

export function AclScene({ layered, step, outcome, text }: {
  layered: boolean; step: number; outcome: LaneOutcome; text: AclCopy;
}) {
  const phase = phaseAt(step);
  const packets: Packet[] = [];
  if (phase === "request") {
    if (layered) {
      packets.push({ path: "M108 89 H180", format: "domain", delay: 0, segment: "service-layer" });
      packets.push({ path: "M260 89 H332", format: "legacy", delay: hop, segment: "layer-legacy" });
    } else {
      packets.push({ path: "M108 89 H332", format: "legacy", delay: 0, segment: "service-legacy" });
    }
  } else if (phase === "response" || phase === "change" || phase === "fix") {
    if (layered) {
      packets.push({ path: "M332 107 H260", format: "legacy", delay: 0, segment: "legacy-layer" });
      if (phase !== "change") {
        packets.push({ path: "M180 107 H108", format: "domain", delay: hop, segment: "layer-service" });
      }
    } else {
      packets.push({ path: "M332 107 H108", format: "legacy", delay: 0, segment: "legacy-service" });
    }
  }

  return (
    <div className="anti-corruption-layer-flow" data-request-flow={layered ? "primary" : "baseline"}>
      <svg className="anti-corruption-layer-scene" viewBox="0 0 440 150" aria-hidden="true">
        <ellipse className="anti-corruption-layer-shadow" cx="68" cy="112" rx="45" ry="13" />
        {layered && <ellipse className="anti-corruption-layer-shadow" cx="220" cy="112" rx="45" ry="13" />}
        <ellipse className="anti-corruption-layer-shadow" cx="372" cy="112" rx="45" ry="13" />
        <path className="anti-corruption-layer-rail request" d="M108 89 H332 M312 83 l9 6 -9 6" />
        <path className="anti-corruption-layer-rail response" d="M332 107 H108 M128 101 l-9 6 9 6" />
        <IsometricNode x={68} y={100} kind="caller" scale={1.05} state={outcome.broken ? "bad" : undefined} />
        {layered && <IsometricNode x={220} y={100} kind="gateway" scale={1.05}
          state={outcome.boundary === "failed" ? "bad" : outcome.boundary === "updated" ? "good" : undefined} />}
        <IsometricNode x={372} y={100} kind="server" scale={1.05} />
        <g key={step}>
          {packets.map(packet => (
            <g key={packet.segment} className={`anti-corruption-layer-packet ${packet.format}`}
              data-segment={packet.segment} data-format={packet.format}
              style={{ offsetPath: `path("${packet.path}")`, animationDelay: `${packet.delay}ms`,
                animationDuration: `${layered ? hop : 2 * hop}ms` }}>
              <circle r="8" />
              <circle className="anti-corruption-layer-glint" cx="-2.5" cy="-2.5" r="2" />
            </g>
          ))}
        </g>
      </svg>
      <div className={`anti-corruption-layer-labels${layered ? " layered" : ""}`}>
        <span><strong>{text.newService[0]}</strong><small>{text.newService[1]}</small>
          {outcome.broken > 0 && <small className="bad">{text.newServiceBroken(outcome.broken)}</small>}</span>
        {layered && <span><strong>{text.layer[0]}</strong><small>{text.layer[1]}</small>
          {outcome.boundary && <small>{text.boundary[outcome.boundary]}</small>}</span>}
        <span><strong>{text.legacy[0]}</strong><small>{text.legacy[1]}</small></span>
      </div>
      {!layered && <p className="muted anti-corruption-layer-direct">{text.directTrack}</p>}
    </div>
  );
}
