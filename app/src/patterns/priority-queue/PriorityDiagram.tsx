import { FlowParticles } from "../../simulation/FlowParticles";
import type { PriorityText } from "./copy";
import { countByPriority, oldestWaiting, priorities } from "./model";
import type { Message, Priority, PriorityLane } from "./model";

export const particleTiming = { duration: 1600, stagger: 90 };
export const starveAfter = 4;

const queueX = 120;
const queueWidth = 260;
const cellWidth = 14;
const cellPitch = 16;
const visibleCells = 12;
const frontCellX = queueX + queueWidth - 8 - cellWidth;
const rowHeight = 50;
const rowTop = (index: number) => 10 + index * 58;
const hubY = 95;
const fifoCellY = 82;

type DiagramProps = {
  lane: PriorityLane;
  prioritized: boolean;
  arrived: readonly Message[];
  step: number;
  text: PriorityText;
};

function Cells({ messages, y }: { messages: readonly Message[]; y: number }) {
  const shown = messages.slice(0, visibleCells);
  return <>
    {shown.map((message, index) => (
      <rect key={message.id} className={`pq-cell pq-${message.priority}`}
        x={frontCellX - index * cellPitch} y={y} width={cellWidth} height="20" rx="2" />
    ))}
    {messages.length > visibleCells && (
      <text className="diagram-caption" x={queueX + 10} y={y + 15}>+{messages.length - visibleCells}</text>
    )}
  </>;
}

export function PriorityDiagram({ lane, prioritized, arrived, step, text }: DiagramProps) {
  const arrivals = countByPriority(arrived);
  const served = countByPriority(lane.served);
  const rowCenter = (priority: Priority) => rowTop(priorities.indexOf(priority)) + 34;
  return (
    <svg className="diagram" viewBox="0 0 500 190" aria-hidden="true" data-request-flow={prioritized ? "primary" : "baseline"}>
      <rect className="diagram-node" x="6" y="65" width="96" height="60" rx="8" />
      <text x="54" y="92" textAnchor="middle">{text.producer}</text>
      <text className="diagram-caption" x="54" y="114" textAnchor="middle">{step === 0 ? "—" : `+${arrived.length}`}</text>
      <rect className="diagram-node" x="398" y="65" width="96" height="60" rx="8" />
      <text x="446" y="92" textAnchor="middle">{text.worker}</text>
      <text className="diagram-caption" x="446" y="114" textAnchor="middle">{step === 0 ? "—" : text.workerCaption(lane.served.length)}</text>
      {prioritized ? priorities.map((priority, index) => {
        const top = rowTop(index);
        const count = lane.waiting.filter(message => message.priority === priority).length;
        const oldest = oldestWaiting(lane, priority, step);
        const starving = priority === "low" && oldest >= starveAfter;
        const centerY = rowCenter(priority);
        return (
          <g key={priority}>
            <path className="route" d={`M102 ${hubY} H110 V${centerY} H118 M112 ${centerY - 6} L118 ${centerY} L112 ${centerY + 6} M382 ${centerY} H390 V${hubY} H396 M390 ${hubY - 6} L396 ${hubY} L390 ${hubY + 6}`} />
            <rect className={`diagram-queue${starving ? " pq-starved" : ""}`} x={queueX} y={top} width={queueWidth} height={rowHeight} rx="8" />
            <text x={queueX + 8} y={top + 18}>{text.classes[priority]}</text>
            <text className={`diagram-caption${starving ? " failure-caption" : ""}`} x={queueX + queueWidth - 8} y={top + 18} textAnchor="end">
              {starving ? text.starving(oldest) : text.waiting(count)}
            </text>
            <Cells messages={lane.waiting.filter(message => message.priority === priority)} y={top + 26} />
          </g>
        );
      }) : <>
        <path className="route" d={`M102 ${hubY} H${queueX - 2} M${queueX - 8} ${hubY - 6} L${queueX - 2} ${hubY} L${queueX - 8} ${hubY + 6} M${queueX + queueWidth + 2} ${hubY} H396 M390 ${hubY - 6} L396 ${hubY} L390 ${hubY + 6}`} />
        <rect className="diagram-queue" x={queueX} y="45" width={queueWidth} height="100" rx="8" />
        <text x={queueX + 8} y="66">{text.fifoQueue}</text>
        <Cells messages={lane.waiting} y={fifoCellY} />
        <text className="diagram-caption" x={queueX + queueWidth - 8} y="130" textAnchor="end">{text.waiting(lane.waiting.length)}</text>
      </>}
      {step > 0 && <g key={step}>
        {prioritized ? priorities.map(priority => (
          <g key={priority}>
            {arrivals[priority] > 0 && <FlowParticles count={arrivals[priority]} tone="wait" timing={particleTiming}
              points={[[102, hubY], [110, rowCenter(priority)], [210, rowCenter(priority)]]} />}
            {served[priority] > 0 && <FlowParticles count={served[priority]} tone="good" timing={particleTiming}
              points={[[374, rowCenter(priority)], [388, hubY], [400, hubY]]} />}
          </g>
        )) : <>
          {arrived.length > 0 && <FlowParticles count={arrived.length} tone="wait" timing={particleTiming}
            points={[[102, hubY], [queueX, hubY], [250, hubY]]} />}
          {lane.served.length > 0 && <FlowParticles count={lane.served.length} tone="good" timing={particleTiming}
            points={[[374, hubY], [388, hubY], [400, hubY]]} />}
        </>}
      </g>}
    </svg>
  );
}
