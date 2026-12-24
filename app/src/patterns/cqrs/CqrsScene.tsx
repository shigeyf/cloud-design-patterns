import type { CSSProperties } from "react";
import { IsometricNode } from "../../simulation/IsometricNode";
import type { CqrsText } from "./copy";
import { waitingCounts, type Lane } from "./model";

type Point = readonly [number, number];
type Traffic = "command" | "query" | "response" | "stale" | "projection";

function Track({ from: [x, y], to: [endX, endY], count, kind, delay = 0, reducedMotion }: {
  from: Point; to: Point; count: number; kind: Traffic; delay?: number; reducedMotion: boolean;
}) {
  const length = Math.hypot(endX - x, endY - y);
  const angle = Math.atan2(endY - y, endX - x) * 180 / Math.PI;
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`}>
      <g className={`cq-track cq-track-${kind}`}>
        <line x2={length} />
        <path d={`M${length / 2 - 4} -4 l4 4 -4 4`} />
      </g>
      {count > 0 && !reducedMotion && (
        <g className={`cq-packet cq-packet-${kind}`} data-traffic={kind} data-count={count}
          style={{ "--cq-distance": `${length}px`, animationDelay: `${delay}ms` } as CSSProperties}>
          <circle r="9" />
          <text textAnchor="middle" dominantBaseline="central" transform={`rotate(${-angle})`}>{count}</text>
        </g>
      )}
    </g>
  );
}

export function CqrsScene({ lane, step, split, lag, text, reducedMotion }: {
  lane: Lane; step: number; split: boolean; lag: number; text: CqrsText; reducedMotion: boolean;
}) {
  const { tick } = lane;
  const waiting = waitingCounts(lane);
  const behind = lane.committed - lane.visible;
  const track = (from: Point, to: Point, count: number, kind: Traffic, delay = 0) =>
    <Track from={from} to={to} count={count} kind={kind} delay={delay} reducedMotion={reducedMotion} />;

  return (
    <div className="cq-scene" data-request-flow={split ? "primary" : "baseline"}>
      <svg className="cq-stage" viewBox="0 0 440 250" aria-hidden="true">
        <g className="cq-shadows">
          <ellipse cx="70" cy="158" rx="50" ry="20" />
          {split ? <>
            <ellipse cx="335" cy="98" rx="50" ry="20" />
            <ellipse cx="335" cy="218" rx="50" ry="20" />
          </> : <ellipse cx="335" cy="158" rx="50" ry="20" />}
        </g>
        <g key={step}>
          {split ? <>
            {track([118, 138], [287, 78], tick.arrivedWrites, "command")}
            {track([287, 88], [118, 148], tick.doneWrites, "response", 1200)}
            {track([118, 152], [287, 198], tick.arrivedReads, "query")}
            {track([287, 208], [118, 162], tick.doneReads, tick.staleReads > 0 ? "stale" : "response", 1200)}
            {track([383, 85], [383, 205], tick.projected, "projection", 600)}
          </> : <>
            {track([118, 133], [287, 133], tick.arrivedWrites, "command")}
            {track([118, 145], [287, 145], tick.arrivedReads, "query")}
            {track([287, 157], [118, 157], tick.doneWrites, "response", 1200)}
            {track([287, 169], [118, 169], tick.doneReads, "response", 1200)}
          </>}
        </g>
        <IsometricNode x={70} y={145} kind="caller" scale={1.1} />
        {split ? <>
          <IsometricNode x={335} y={85} kind="server" scale={1.1} state={tick.doneWrites > 0 ? "good" : undefined} />
          <IsometricNode x={335} y={205} kind="server" scale={1.1} state={tick.staleReads > 0 ? "wait" : tick.doneReads > 0 ? "good" : undefined} />
        </> : <IsometricNode x={335} y={145} kind="server" scale={1.1}
          state={tick.doneReads + tick.doneWrites > 0 ? "good" : undefined} />}
        <g className="cq-stage-labels" textAnchor="middle">
          <text x="70" y="207">{text.clients}</text>
          {split ? <>
            <text x="335" y="17">{text.commandLabel}</text>
            <text x="335" y="137">{text.queryLabel}</text>
          </> : <text x="335" y="207">{text.sharedLabel}</text>}
        </g>
      </svg>
      <div className="cq-scene-details">
        <div><strong>{text.clients}</strong><span>{text.clientsRole}</span>
          <span>{text.writeArriving(tick.arrivedWrites)} · {text.readArriving(tick.arrivedReads)}</span></div>
        {split ? <>
          <div><strong>{text.writeNode}</strong><span>{text.writeRole}</span><span>{text.version(lane)}</span>
            <span>{text.waiting(waiting.commands, 0)}</span></div>
          <div><strong>{text.readNode}</strong><span>{text.readRole}</span>
            <span>{text.readVersion(lane)}{behind > 0 ? ` · ${text.behindBadge(behind)}` : ""}</span>
            <span>{text.waiting(0, waiting.queries)}</span></div>
          <div className="cq-projection"><strong>{text.projectionLabel}</strong><span>{text.projection(lane, lag)}</span></div>
        </> : <div><strong>{text.singleNode}</strong><span>{text.singleRole}</span><span>{text.version(lane)}</span>
          <span>{text.waiting(waiting.commands, waiting.queries)}</span></div>}
      </div>
      <p className="cq-legend">{text.trafficLegend}</p>
    </div>
  );
}
