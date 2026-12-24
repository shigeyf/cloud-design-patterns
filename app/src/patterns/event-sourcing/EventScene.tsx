import { IsometricNode } from "../../simulation/IsometricNode";
import { replayedCount, type EventSourcingState } from "./model";

const request = "M110 80 H160";
const transfer = "M260 80 H310";
const directResponse = "M160 99 H110";
const sourcedResponse = "M310 100 L300 127 H120 L110 100";

function Packet({ path, delay, kind }: { path: string; delay: number; kind: "request" | "event" | "snapshot" | "success" | "failure" }) {
  return (
    <g className={`es-packet es-packet-${kind}`} data-traffic={kind}
      style={{ offsetPath: `path("${path}")`, animationDelay: `${delay}ms` }}>
      <circle r="7" />
      <circle className="es-packet-glint" cx="-2" cy="-2" r="2" />
    </g>
  );
}

export function EventScene({ state, sourced }: { state: EventSourcingState; sourced: boolean }) {
  const outcome = state.last?.sourced;
  const replay = outcome?.replay;
  const count = replay ? replayedCount(replay) : 0;
  const question = state.last?.overwrite.kind === "unavailable";
  return (
    <svg className="es-scene" viewBox="0 0 420 150" aria-hidden="true"
      data-request-flow={sourced ? "primary" : "baseline"}>
      <ellipse className="es-shadow" cx="60" cy="106" rx="45" ry="12" />
      <ellipse className="es-shadow" cx="210" cy="106" rx="45" ry="12" />
      {sourced && <ellipse className="es-shadow" cx="360" cy="106" rx="45" ry="12" />}
      <path className="es-rail es-request-rail" d={request} />
      <path className="es-rail es-return-rail" d={sourced ? sourcedResponse : directResponse} />
      {sourced && <path className="es-rail es-event-rail" d={transfer} />}
      <IsometricNode x={60} y={90} kind="caller" scale={1.15} />
      <IsometricNode x={210} y={90} kind="server" scale={1.15}
        state={state.last ? (sourced || !question ? "good" : "bad") : undefined} />
      {sourced
        ? <IsometricNode x={360} y={90} kind="gateway" scale={1.15} state={outcome ? "good" : undefined} />
        : <g className="es-missing"><IsometricNode x={360} y={90} kind="server" scale={1.15} />
            <path d="M342 52 L378 88 M378 52 L342 88" />
          </g>}
      <g key={state.step}>
        {state.last && <Packet path={request} delay={0} kind="request" />}
        {sourced && outcome && <>
          {replay && replay.from > 0 && <Packet path={transfer} delay={700} kind="snapshot" />}
          {Array.from({ length: Math.min(count, 8) }, (_, index) =>
            <Packet key={index} path={transfer} delay={(replay && replay.from > 0 ? 1400 : 700) + index * 20} kind="event" />)}
          {outcome.kind === "appended" && <Packet path={transfer} delay={2200} kind="event" />}
          <Packet path={sourcedResponse} delay={2900} kind="success" />
        </>}
        {!sourced && state.last && <Packet path={directResponse} delay={700} kind={question ? "failure" : "success"} />}
      </g>
    </svg>
  );
}
