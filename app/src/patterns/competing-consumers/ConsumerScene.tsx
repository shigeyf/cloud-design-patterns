import { FlowParticles } from "../../simulation/FlowParticles";
import { IsometricBlock, IsometricNode } from "../../simulation/IsometricNode";
import type { ConsumerText } from "./copy";
import type { Lane } from "./model";

const center = 177;
const queueX = 195;
const busX = 294;

function workerPosition(index: number, count: number): readonly [number, number] {
  if (count === 1) return [350, center];
  return [350 + (index % 2) * 95, 82 + Math.floor(index / 2) * 95];
}

function slotPoints(index: number) {
  const u = -31 + (index % 6) * 10;
  const v = -23 + Math.floor(index / 6) * 8;
  return [[u, v], [u + 7, v], [u + 7, v + 5], [u, v + 5]]
    .map(([x, y]) => `${x - y},${(x + y) / 2 - 18}`).join(" ");
}

export function ConsumerScene({ lane, previous, step, group, text }: {
  lane: Lane;
  previous: Lane | null;
  step: number;
  group: boolean;
  text: ConsumerText;
}) {
  const positions = lane.consumers.map((_, index) => workerPosition(index, lane.consumers.length));
  const returnedFrom = previous?.consumers.findIndex((consumer, index) =>
    consumer.status === "down" && consumer.message !== null && lane.consumers[index]?.message?.id !== consumer.message.id
  ) ?? -1;

  return (
    <svg className="diagram cc-scene" viewBox="0 0 500 340" aria-hidden="true"
      data-request-flow={group ? "primary" : "baseline"}>
      <g className="cc-routes">
        <path d={`M91 ${center} H133 M257 ${center} H${busX}`} />
        {positions.map(([x, y], index) => (
          <g key={index}>
            <path d={`M${busX} ${center} V${y + 29} H${x} V${y + 15}`} />
            <path className="cc-output-route" d={`M${x + 25} ${y + 8} H${x + 42}`} />
            <circle className="cc-output-end" cx={x + 42} cy={y + 8} r="2.5" />
          </g>
        ))}
      </g>

      <IsometricNode x={64} y={center} kind="caller" />
      <text x="64" y={center + 39} textAnchor="middle">{text.producer}</text>
      <text className="diagram-caption" x="64" y={center + 57} textAnchor="middle">+{lane.arrived}</text>

      <g transform={`translate(${queueX} ${center})`} className="cc-queue">
        <IsometricBlock u={-35} v={-27} z={0} width={70} depth={54} height={18} />
        {Array.from({ length: 36 }, (_, index) => <polygon key={index} className="cc-slot" points={slotPoints(index)} />)}
        {lane.queue.slice(0, 36).map((message, index) => (
          <g key={message.id} className={message.deliveries > 0 ? "cc-queued-message cc-redelivery" : "cc-queued-message"}
            data-message-id={message.id}>
            <IsometricBlock u={-31 + (index % 6) * 10} v={-23 + Math.floor(index / 6) * 8}
              z={18} width={7} depth={5} height={5} />
          </g>
        ))}
      </g>
      <text x={queueX} y={center + 51} textAnchor="middle">{text.queue} · {lane.queue.length}</text>

      {lane.consumers.map((consumer, index) => {
        const [x, y] = positions[index];
        const status = consumer.status === "busy" && consumer.message
          ? text.busy(consumer.message.id)
          : consumer.status === "down"
            ? `${text.down}${consumer.message ? ` #${consumer.message.id}` : ""}`
            : text.idle;
        return (
          <g key={index} data-consumer={index + 1} data-status={consumer.status}>
            <IsometricNode x={x} y={y} scale={0.72} kind="server"
              state={consumer.status === "busy" ? "wait" : consumer.status === "down" ? "bad" : undefined} />
            <text className="cc-worker-label" x={x} y={y + 45} textAnchor="middle">C{index + 1} · {status}</text>
          </g>
        );
      })}

      {previous && <g key={step}>
        <g data-flow="arrival"><FlowParticles count={lane.arrived} points={[[91, center], [105, center], [119, center], [133, center]]} tone="wait" /></g>
        {lane.claimed.map(index => {
          const [x, y] = positions[index];
          return <g key={`claim-${index}`} data-flow="claim" data-worker={index + 1}>
            <FlowParticles tone="wait" points={[[257, center], [busX, center], [busX, y + 29], [x, y + 29]]} />
          </g>;
        })}
        {lane.finished.map(({ consumer }) => {
          const [x, y] = positions[consumer];
          return <g key={`done-${consumer}`} data-flow="finished" data-worker={consumer + 1}>
            <FlowParticles tone="good" points={[[x + 25, y + 8], [x + 30, y + 8], [x + 36, y + 8], [x + 42, y + 8]]} />
          </g>;
        })}
        {lane.returned > 0 && returnedFrom >= 0 && (() => {
          const [x, y] = positions[returnedFrom];
          return <g data-flow="return" data-worker={returnedFrom + 1}>
            <FlowParticles tone="bad" points={[[x, y + 29], [busX, y + 29], [busX, center], [257, center]]} />
          </g>;
        })()}
      </g>}
    </svg>
  );
}
