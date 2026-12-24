import type { CSSProperties } from "react";
import { IsometricNode } from "../../simulation/IsometricNode";
import type { AmbassadorCopy } from "./copy";
import type { Attempt, CallRecord, Lane } from "./model";

type Packet = { hop: number; status?: Attempt["status"]; back?: boolean };

function Link({ start, end, packets }: { start: number; end: number; packets: Packet[] }) {
  const length = end - start;
  return (
    <g transform={`translate(${start} 0)`}>
      <path className="ambassador-rail-bed" d={`M0 94H${length} M0 110H${length}`} />
      <path className="ambassador-rail-send" d={`M0 94H${length}`} />
      <path className="ambassador-rail-return" d={`M0 110H${length}`} />
      <path className="ambassador-rail-arrow" d={`M${length / 2 - 4} 90l5 4-5 4 M${length / 2 + 4} 106l-5 4 5 4`} />
      {packets.map(({ hop, status, back }) => (
        <g key={`${hop}-${back ? "back" : "out"}`}
          className={`ambassador-packet${back ? " ambassador-packet-return" : ""}`}
          data-status={status}
          style={{ "--travel": `${length}px`, "--n": hop } as CSSProperties}>
          <circle cy={back ? 110 : 94} r="6" />
          {back
            ? <path className="ambassador-packet-mark" d={status === 200 ? "M-3 110l2 2 4-5" : "M-2.5 107.5l5 5m0-5-5 5"} />
            : <circle className="ambassador-packet-glint" cx="-2" cy="92" r="1.5" />}
        </g>
      ))}
    </g>
  );
}

export function AmbassadorScene({ lane, last, step, text, reducedMotion }: {
  lane: Lane; last?: CallRecord; step: number; text: AmbassadorCopy; reducedMotion: boolean;
}) {
  const guarded = lane === "ambassador";
  const attempts = last?.[lane].attempts ?? [];
  const final = attempts.at(-1);
  const localPackets: Packet[] = final && !reducedMotion
    ? [{ hop: 0 }, { hop: guarded ? 1 + 2 * attempts.length : 1, status: final.status, back: true }]
    : [];
  const remotePackets: Packet[] = reducedMotion ? [] : attempts.flatMap(({ status }, index) => [
    { hop: 1 + 2 * index }, { hop: 2 + 2 * index, status, back: true },
  ]);
  return (
    <div className="ambassador-scene" data-request-flow={guarded ? "primary" : "baseline"}>
      <svg className="ambassador-stage" viewBox="0 0 440 165" aria-hidden="true" focusable="false">
        <path className="ambassador-ground-edge" d="M5 112 140 44H300L435 112V119L300 158H140L5 119Z" />
        <path className="ambassador-ground" d="M5 112 140 44H300L435 112 300 151H140Z" />
        {guarded && <path className="ambassador-host-boundary" d="M12 105 93 64H226L286 95 205 138H72Z" />}
        <g key={step}>
          <Link start={100} end={guarded ? 175 : 340} packets={localPackets} />
          {guarded && <Link start={265} end={340} packets={remotePackets} />}
        </g>
        <IsometricNode x={55} y={110} kind="caller" />
        {guarded && <IsometricNode x={220} y={110} kind="gateway" />}
        <IsometricNode x={385} y={110} kind="server" state={final ? (final.status === 200 ? "good" : "bad") : undefined} />
      </svg>
      {guarded && <p className="ambassador-host-label">{text.host}</p>}
      <div className={`ambassador-scene-labels${guarded ? " ambassador-scene-labels-guarded" : ""}`}>
        <span><strong>{text.app}</strong><small>{text.appNote}</small></span>
        {guarded && <span><strong>{text.ambassador}</strong><small>{text.ambassadorNote}</small></span>}
        <span><strong>{text.remote}</strong></span>
      </div>
    </div>
  );
}
