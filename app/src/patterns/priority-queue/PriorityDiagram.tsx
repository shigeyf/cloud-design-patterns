import type { CSSProperties } from "react";
import { IsometricNode } from "../../simulation/IsometricNode";
import type { PriorityText } from "./copy";
import { oldestWaiting, priorities } from "./model";
import type { Message, Priority, PriorityLane } from "./model";

export const particleTiming = { duration: 1600, stagger: 90 };
export const starveAfter = 4;

const rowY = (index: number) => 66 + index * 50;
const source = [120, 116] as const;
const worker = [400, 116] as const;
const path = (points: readonly (readonly [number, number])[]) => `M${points.join(" L")}`;
const intake = (y: number) => path([source, [140, 116], [140, y], [165, y]]);
const dispatch = (y: number) => path([[325, y], [350, y], [350, 116], worker]);

type DiagramProps = {
  lane: PriorityLane;
  prioritized: boolean;
  arrived: readonly Message[];
  step: number;
  text: PriorityText;
};

function Packets({ messages, route, tone }: {
  messages: readonly Message[]; route: string; tone: "good" | "wait";
}) {
  return <g data-packet-group={tone} data-route={route}>
    {messages.slice(0, 4).map((message, index) => <circle key={message.id} r="7"
      className={`particle ${tone} pq-packet`} data-priority={message.priority} data-message={message.id}
      style={{ offsetPath: `path('${route}')`, animationDelay: `${index * particleTiming.stagger}ms`,
        animationDuration: `${particleTiming.duration}ms` } satisfies CSSProperties} />)}
  </g>;
}

function QueueRow({ y, messages, selected, title, starving, text, tall }: {
  y: number; messages: readonly Message[]; selected: readonly Message[]; title: string;
  starving: boolean; text: PriorityText; tall: boolean;
}) {
  const visible = messages.slice(0, 9);
  const top = y - (tall ? 24 : 12);
  const bottom = y + (tall ? 28 : 20);
  return <g className={`pq-rack${starving ? " pq-starved" : ""}`} data-selected={selected.length}>
    <polygon className="pq-rack-top" points={`165,${top} 180,${top - 8} 325,${top - 8} 310,${top}`} />
    <polygon className="pq-rack-side" points={`310,${top} 325,${top - 8} 325,${bottom - 8} 310,${bottom}`} />
    <polygon className="pq-rack-front" points={`165,${top} 310,${top} 310,${bottom} 165,${bottom}`} />
    <text className="pq-rack-title" x="170" y={y - 1}>{title}</text>
    <text className="pq-rack-count" x="305" y={y - 1} textAnchor="end">{messages.length}</text>
    {visible.map((message, index) => <rect key={message.id} className={`pq-cell pq-${message.priority}`}
      x={296 - index * 13} y={y + 5} width="10" height="10" rx="1" />)}
    {messages.length > visible.length && <text className="pq-rack-more" x="170" y={y + 15}>{text.moreCells(messages.length - visible.length)}</text>}
    {selected.length > 0 && <circle className="pq-selected" cx="334" cy={y} r="5" />}
  </g>;
}

export function PriorityDiagram({ lane, prioritized, arrived, step, text }: DiagramProps) {
  const rows: { key: Priority | "fifo"; y: number; waiting: readonly Message[]; served: readonly Message[]; title: string; starving: boolean }[] = prioritized
    ? priorities.map((priority, index) => ({
      key: priority, y: rowY(index), waiting: lane.waiting.filter(message => message.priority === priority),
      served: lane.served.filter(message => message.priority === priority), title: text.classes[priority],
      starving: priority === "low" && oldestWaiting(lane, priority, step) >= starveAfter,
    }))
    : [{ key: "fifo", y: 116, waiting: lane.waiting, served: lane.served, title: text.fifoQueue, starving: false }];
  return <div className="pq-scene" aria-hidden="true">
    <svg className="diagram" viewBox="0 0 520 215" data-request-flow={prioritized ? "primary" : "baseline"}>
      {rows.map(row => <g key={row.key}>
        <path className="route pq-rail" data-rail={`intake-${row.key}`} d={intake(row.y)} />
        <path className={`route pq-rail${row.served.length ? " pq-active-rail" : ""}`}
          data-rail={`dispatch-${row.key}`} d={dispatch(row.y)} />
      </g>)}
      <IsometricNode x={68} y={116} kind="caller" scale={1.18} />
      <IsometricNode x={452} y={116} kind="server" scale={1.18} state={lane.served.length ? "good" : undefined} />
      {rows.map(row => <QueueRow key={row.key} y={row.y} messages={row.waiting} selected={row.served}
        title={row.title} starving={row.starving} text={text} tall={!prioritized} />)}
      {step > 0 && <g key={step}>{rows.map(row => <g key={row.key}>
        <Packets messages={row.key === "fifo" ? arrived : arrived.filter(message => message.priority === row.key)}
          route={intake(row.y)} tone="wait" />
        <Packets messages={row.served} route={dispatch(row.y)} tone="good" />
      </g>)}</g>}
    </svg>
    <div className="pq-scene-labels">
      <span><strong>{text.producer}</strong><small>{step === 0 ? "—" : `+${arrived.length}`}</small></span>
      <span><strong>{prioritized ? text.priorityColumn : text.fifoQueue}</strong><small>{text.waiting(lane.waiting.length)}</small></span>
      <span><strong>{text.worker}</strong><small>{step === 0 ? "—" : text.workerCaption(lane.served.length)}</small></span>
    </div>
  </div>;
}
