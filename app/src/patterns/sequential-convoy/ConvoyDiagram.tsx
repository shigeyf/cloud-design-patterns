import { FlowParticles } from "../../simulation/FlowParticles";
import type { ConvoyText } from "./copy";
import { groupLetter, groupOf, messageDuration, messageIndex, messagesPerGroup, pendingMessages, seqOf } from "./model";
import type { ConvoyConfig, ConsumerState, LaneState } from "./model";

const center = 160;
const queueHeight = 74;
const consumerTop = 90;
const consumerPitch = 36;
const consumerHeight = 30;
const resultPitch = 26;
const slotWidth = 84;
const slotX = (seq: number) => 36 + seq * (slotWidth + 6);
const chipsPerRow = 8;
const queueChipY = (index: number) => 30 + Math.floor(index / chipsPerRow) * 24;
const queueChipX = (index: number) => 26 + (index % chipsPerRow) * 34;
const particleTiming = { duration: 1000, stagger: 0 };

// Longer than the particle animation so a step is not replaced mid-flight.
export const playbackInterval = 1600;

const consumerY = (index: number) => consumerTop + index * consumerPitch;
const consumerCenter = (index: number) => consumerY(index) + consumerHeight / 2;
const resultsTop = (rows: number) => consumerTop + rows * consumerPitch + 6;
const resultY = (rows: number, group: number) => resultsTop(rows) + group * resultPitch;
const diagramHeight = (rows: number, groups: number) => resultsTop(rows) + groups * resultPitch + 4;

function Chip({ x, y, groups, message, late = false, held = false }: {
  x: number; y: number; groups: number; message: number; late?: boolean; held?: boolean;
}) {
  const group = groupOf(groups, message);
  return (
    <g className={`chip g${group}${late ? " late" : ""}${held ? " held" : ""}`}>
      <rect x={x} y={y} width="34" height="20" rx="5" />
      <text x={x + 17} y={y + 15} textAnchor="middle">{groupLetter(group)}{seqOf(groups, message) + 1}</text>
    </g>
  );
}

function Consumer({ index, consumer, lane, config, step, sessions, text }: {
  index: number; consumer: ConsumerState; lane: LaneState; config: ConvoyConfig; step: number; sessions: boolean; text: ConvoyText;
}) {
  const { groups } = config.settings;
  const y = consumerY(index);
  const down = consumer.downUntil > step;
  const message = consumer.message;
  const held = lane.unsettled && lane.unsettled.consumer === index ? lane.unsettled : null;
  const className = `diagram-node${message !== null ? " consumer-active" : ""}${down ? " consumer-down" : ""}`;
  const elapsed = message === null ? 0 : messageDuration(config, message) - consumer.remaining;
  return (
    <g>
      <rect className={className} x="14" y={y} width="292" height={consumerHeight} rx="8" />
      <text x="24" y={y + 20}>C{index + 1}</text>
      {down && (
        <>
          {held && <Chip x={60} y={y + 5} groups={groups} message={held.message} held />}
          <text className="diagram-caption bad" x="296" y={y + 20} textAnchor="end">
            {held ? text.down(held.releaseAt - step) : text.restarting}
          </text>
        </>
      )}
      {!down && message === null && <text className="diagram-caption" x="60" y={y + 20}>{text.idleConsumer}</text>}
      {!down && message !== null && (
        <>
          <Chip x={60} y={y + 5} groups={groups} message={message} late={lane.outOfOrder[message]} />
          <text className="diagram-caption" x="100" y={y + 20}>{text.stepNames[seqOf(groups, message)]}</text>
          {Array.from({ length: messageDuration(config, message) }, (_, slot) => (
            <rect className={`slot${slot < elapsed ? " filled" : ""}`} key={slot} x={152 + slot * 10} y={y + 10} width="8" height="10" rx="2" />
          ))}
          {sessions && consumer.group !== null && (
            <text className="diagram-caption lock" x="296" y={y + 20} textAnchor="end">{text.lock(groupLetter(consumer.group))}</text>
          )}
        </>
      )}
    </g>
  );
}

export function ConvoyDiagram({ kind, step, lane, config, text }: {
  kind: "baseline" | "sessions"; step: number; lane: LaneState; config: ConvoyConfig; text: ConvoyText;
}) {
  const { groups, consumers: rows } = config.settings;
  const sessions = kind === "sessions";
  const pending = pendingMessages(lane);
  const height = diagramHeight(rows, groups);
  const running = new Set(lane.consumers.flatMap(consumer => consumer.message === null ? [] : [consumer.message]));
  return (
    <svg className="diagram" viewBox={`0 0 320 ${height}`} aria-hidden="true" data-request-flow={sessions ? "primary" : "baseline"}>
      <rect className="diagram-queue" x="14" y="6" width="292" height={queueHeight} rx="8" />
      <text className="diagram-caption" x="24" y="24">{sessions ? text.sessionQueue : text.queue}</text>
      {pending.map((message, index) => <Chip key={message} x={queueChipX(index)} y={queueChipY(index)} groups={groups} message={message} />)}
      <path className="route" d={`M${center} ${6 + queueHeight} V${consumerTop - 1}`} />
      {lane.consumers.map((consumer, index) => (
        <Consumer key={index} index={index} consumer={consumer} lane={lane} config={config} step={step} sessions={sessions} text={text} />
      ))}
      {Array.from({ length: groups }, (_, group) => (
        <g key={group} className={`result g${group}`}>
          <text x="22" y={resultY(rows, group) + 16}>{groupLetter(group)}</text>
          {Array.from({ length: messagesPerGroup }, (_, seq) => {
            const message = messageIndex(groups, group, seq);
            const state = lane.done[message] ? (lane.outOfOrder[message] ? "late" : "done") : running.has(message) ? "running" : "waiting";
            return (
              <g key={seq} className={`result-slot ${state}`}>
                <rect x={slotX(seq)} y={resultY(rows, group)} width={slotWidth} height="22" rx="5" />
                <text className="diagram-caption" x={slotX(seq) + slotWidth / 2} y={resultY(rows, group) + 16} textAnchor="middle">{text.stepNames[seq]}</text>
              </g>
            );
          })}
        </g>
      ))}
      <g key={step}>
        {lane.consumers.map((consumer, index) => (
          <g key={index}>
            {consumer.started && <FlowParticles points={[[center, 56], [center, consumerCenter(index)]]} tone="wait" timing={particleTiming} />}
            {consumer.settled !== null && (
              <FlowParticles
                points={[[center, consumerCenter(index)], [slotX(seqOf(groups, consumer.settled)) + slotWidth / 2, resultY(rows, groupOf(groups, consumer.settled)) + 11]]}
                tone="good" timing={particleTiming} />
            )}
          </g>
        ))}
      </g>
    </svg>
  );
}
