import type { CSSProperties } from "react";
import { IsometricNode } from "../../simulation/IsometricNode";
import type { ConvoyText } from "./copy";
import { groupLetter, groupOf, messageDuration, messageIndex, messagesPerGroup, pendingMessages, seqOf } from "./model";
import type { ConvoyConfig, ConsumerState, LaneState } from "./model";

// Longer than the message animation so a step is not replaced mid-flight.
export const playbackInterval = 1600;

const queueTop = 26;
const queueBottom = (groups: number, sessions: boolean) => queueTop + 35 + (sessions ? groups * 26 : 2 * 26);
const consumerTop = (bottom: number) => bottom + 32;
const consumerY = (bottom: number, index: number) => consumerTop(bottom) + index * 72;
const resultsTop = (bottom: number, rows: number) => consumerTop(bottom) + rows * 72 + 28;
const resultY = (bottom: number, rows: number, group: number) => resultsTop(bottom, rows) + 32 + group * 26;
const slotX = (seq: number) => 77 + seq * 77;

function Chip({ x, y, groups, message, late = false, held = false }: {
  x: number; y: number; groups: number; message: number; late?: boolean; held?: boolean;
}) {
  const group = groupOf(groups, message);
  return (
    <g className={`chip g${group}${late ? " late" : ""}${held ? " held" : ""}`} data-message={`${groupLetter(group)}${seqOf(groups, message) + 1}`}>
      <rect x={x} y={y} width="32" height="20" rx="4" />
      <text x={x + 16} y={y + 15} textAnchor="middle">{groupLetter(group)}{seqOf(groups, message) + 1}</text>
    </g>
  );
}

function Box({ x, y, width, height, className }: { x: number; y: number; width: number; height: number; className: string }) {
  return (
    <g className={`convoy-box ${className}`}>
      <polygon className="convoy-side" points={`${x + width},${y} ${x + width + 18},${y - 10} ${x + width + 18},${y + height - 10} ${x + width},${y + height}`} />
      <polygon className="convoy-front" points={`${x},${y} ${x + width},${y} ${x + width},${y + height} ${x},${y + height}`} />
      <polygon className="convoy-top" points={`${x},${y} ${x + 18},${y - 10} ${x + width + 18},${y - 10} ${x + width},${y}`} />
    </g>
  );
}

function Consumer({ index, consumer, lane, config, step, sessions, text, y }: {
  index: number; consumer: ConsumerState; lane: LaneState; config: ConvoyConfig; step: number; sessions: boolean; text: ConvoyText; y: number;
}) {
  const { groups } = config.settings;
  const down = consumer.downUntil > step;
  const message = consumer.message;
  const held = lane.unsettled?.consumer === index ? lane.unsettled : null;
  const elapsed = message === null ? 0 : messageDuration(config, message) - consumer.remaining;
  return (
    <g data-consumer={index + 1} data-state={down ? "down" : message !== null ? "active" : "idle"}>
      <IsometricNode x={115} y={y + 55} kind="server" scale={1.05}
        state={down ? "bad" : message !== null ? "wait" : undefined} />
      <circle className="convoy-led" cx="183" cy={y + 17} r="3" />
      <text x="192" y={y + 21}>C{index + 1}</text>
      {down ? <>
        {held && <Chip x={222} y={y + 6} groups={groups} message={held.message} held />}
        <text className="diagram-caption bad" x="192" y={y + 45}>{held ? text.down(held.releaseAt - step) : text.restarting}</text>
      </> : message === null ? <text className="diagram-caption" x="225" y={y + 21}>{text.idleConsumer}</text> : <>
        <Chip x={222} y={y + 6} groups={groups} message={message} late={lane.outOfOrder[message]} />
        <text className="diagram-caption" x="192" y={y + 45}>{text.stepNames[seqOf(groups, message)]}</text>
        {Array.from({ length: messageDuration(config, message) }, (_, slot) => (
          <rect className={`slot${slot < elapsed ? " filled" : ""}`} key={slot} x={192 + slot * 9} y={y + 51} width="7" height="6" rx="1" />
        ))}
        {sessions && consumer.group !== null && <text className="diagram-caption lock" x="310" y={y + 45} textAnchor="end">{text.lock(groupLetter(consumer.group))}</text>}
      </>}
    </g>
  );
}

type Point = readonly [number, number];
function MovingMessage({ message, groups, from, turn, bend = turn, to, phase, late }: {
  message: number; groups: number; from: Point; turn: Point; bend?: Point; to: Point; phase: "dispatch" | "settle"; late?: boolean;
}) {
  const motion = {
    "--from-x": `${from[0]}px`, "--from-y": `${from[1]}px`,
    "--turn-x": `${turn[0]}px`, "--turn-y": `${turn[1]}px`,
    "--bend-x": `${bend[0]}px`, "--bend-y": `${bend[1]}px`,
    "--to-x": `${to[0]}px`, "--to-y": `${to[1]}px`,
  } as CSSProperties;
  return <g className="convoy-moving" data-phase={phase} data-moving-message={`${groupLetter(groupOf(groups, message))}${seqOf(groups, message) + 1}`} style={motion}>
    <Chip x={-16} y={-10} groups={groups} message={message} late={late} />
  </g>;
}

export function ConvoyDiagram({ kind, step, lane, config, text }: {
  kind: "baseline" | "sessions"; step: number; lane: LaneState; config: ConvoyConfig; text: ConvoyText;
}) {
  const { groups } = config.settings;
  const rows = lane.consumers.length;
  const sessions = kind === "sessions";
  const pending = pendingMessages(lane);
  const bottom = queueBottom(groups, sessions);
  const resultTop = resultsTop(bottom, rows);
  const resultBottom = resultTop + 34 + groups * 26;
  const running = new Set(lane.consumers.flatMap(consumer => consumer.message === null ? [] : [consumer.message]));
  return (
    <svg className="diagram convoy-scene" viewBox={`0 0 380 ${resultBottom + 18}`} aria-hidden="true" focusable="false" data-request-flow={sessions ? "primary" : "baseline"}>
      <path className="convoy-route" d={`M55 ${bottom} V${consumerY(bottom, rows - 1) + 65} M325 ${consumerY(bottom, 0) + 65} V${resultY(bottom, rows, groups - 1) + 11}`} />
      {lane.consumers.map((_, index) => <g key={index}>
        <path className="convoy-route" d={`M55 ${consumerY(bottom, index) + 65} H70 M160 ${consumerY(bottom, index) + 65} H325`} />
      </g>)}
      {Array.from({ length: groups }, (_, group) => <path key={group} className="convoy-route" d={`M325 ${resultY(bottom, rows, group) + 11} H302`} />)}
      <Box x={30} y={queueTop} width={320} height={bottom - queueTop} className="convoy-queue" />
      <text x="42" y={queueTop + 20}>{sessions ? text.sessionQueue : text.queue}</text>
      {sessions ? Array.from({ length: groups }, (_, group) => (
        <g key={group} className={`convoy-queue-row g${group}`} data-session={groupLetter(group)}>
          <rect x="41" y={queueTop + 29 + group * 26} width="298" height="23" rx="3" />
          <text x="49" y={queueTop + 45 + group * 26}>{groupLetter(group)}</text>
          {pending.filter(message => groupOf(groups, message) === group).map(message =>
            <Chip key={message} x={80 + seqOf(groups, message) * 40} y={queueTop + 30 + group * 26} groups={groups} message={message} />)}
        </g>
      )) : pending.map((message, index) => <Chip key={message} x={43 + (index % 8) * 36} y={queueTop + 30 + Math.floor(index / 8) * 26} groups={groups} message={message} />)}
      {lane.consumers.map((consumer, index) => <Consumer key={index} index={index} consumer={consumer} lane={lane} config={config} step={step} sessions={sessions} text={text} y={consumerY(bottom, index)} />)}
      <Box x={42} y={resultTop} width={260} height={resultBottom - resultTop} className="convoy-results" />
      <text className="diagram-caption" x="54" y={resultTop + 20}>{text.progress}</text>
      {Array.from({ length: groups }, (_, group) => (
        <g key={group} className={`result g${group}`}>
          <text x="55" y={resultY(bottom, rows, group) + 16}>{groupLetter(group)}</text>
          {Array.from({ length: messagesPerGroup }, (_, seq) => {
            const message = messageIndex(groups, group, seq);
            const state = lane.done[message] ? (lane.outOfOrder[message] ? "late" : "done") : running.has(message) ? "running" : "waiting";
            return <g key={seq} className={`result-slot ${state}`} data-result={`${groupLetter(group)}${seq + 1}`} data-state={state}>
              <rect x={slotX(seq)} y={resultY(bottom, rows, group)} width="70" height="22" rx="4" />
              <text className="diagram-caption" x={slotX(seq) + 35} y={resultY(bottom, rows, group) + 16} textAnchor="middle">{text.stepNames[seq]}</text>
            </g>;
          })}
        </g>
      ))}
      <g key={step}>
        {lane.consumers.map((consumer, index) => <g key={index}>
          {consumer.started && consumer.message !== null && <MovingMessage message={consumer.message} groups={groups} phase="dispatch" late={lane.outOfOrder[consumer.message]}
            from={[55, bottom]} turn={[55, consumerY(bottom, index) + 65]} to={[70, consumerY(bottom, index) + 65]} />}
          {consumer.settled !== null && <MovingMessage message={consumer.settled} groups={groups} phase="settle" late={lane.outOfOrder[consumer.settled]}
            from={[160, consumerY(bottom, index) + 65]} turn={[325, consumerY(bottom, index) + 65]}
            bend={[325, resultY(bottom, rows, groupOf(groups, consumer.settled)) + 11]} to={[302, resultY(bottom, rows, groupOf(groups, consumer.settled)) + 11]} />}
        </g>)}
      </g>
    </svg>
  );
}
