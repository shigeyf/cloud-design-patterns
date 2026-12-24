import type { CSSProperties } from "react";
import { IsometricBlock, IsometricNode } from "../../simulation/IsometricNode";
import type { PubSubText } from "./copy";
import type { PubSubLane } from "./model";

type Point = readonly [number, number];

function Packets({ count, points, tone, delay = 0 }: {
  count: number; points: readonly [Point, Point, Point, Point]; tone: "good" | "wait" | "bad"; delay?: number;
}) {
  return Array.from({ length: Math.min(count, 4) }, (_, index) => (
    <circle key={index} className={`particle ${tone}`} r="5" style={{
      animationDelay: `${delay + index * 65}ms`, animationDuration: "750ms",
      "--x0": `${points[0][0]}px`, "--y0": `${points[0][1]}px`,
      "--x1": `${points[1][0]}px`, "--y1": `${points[1][1]}px`,
      "--x2": `${points[2][0]}px`, "--y2": `${points[2][1]}px`,
      "--x3": `${points[3][0]}px`, "--y3": `${points[3][1]}px`,
    } as CSSProperties} />
  ));
}

function Subscription({ x, y, backlog }: { x: number; y: number; backlog: number }) {
  return (
    <g transform={`translate(${x} ${y})`} className="ps-subscription" data-backlog={backlog}>
      <IsometricBlock u={-19} v={-15} z={0} width={38} depth={30} height={10} />
      {Array.from({ length: Math.min(backlog, 6) }, (_, index) => (
        <g key={index} className="ps-stored-message">
          <IsometricBlock u={-15 + (index % 3) * 10} v={-11 + Math.floor(index / 3) * 10}
            z={10} width={7} depth={7} height={5} />
        </g>
      ))}
    </g>
  );
}

export function PubSubScene({ lane, previous, step, published, text, topic }: {
  lane: PubSubLane; previous: PubSubLane | null; step: number; published: number; text: PubSubText; topic: boolean;
}) {
  const rowY = (index: number) => 65 + index * 70;
  const middle = (rowY(0) + rowY(lane.subscribers.length - 1)) / 2;
  const height = rowY(lane.subscribers.length - 1) + 52;
  const bus = topic ? 254 : 190;
  const output = topic ? 218 : 85;

  return (
    <svg className="diagram ps-scene" viewBox={`0 0 500 ${height}`} aria-hidden="true" focusable="false"
      data-request-flow={topic ? "primary" : "baseline"}>
      <g className="ps-rails">
        {topic && <path d={`M85 ${middle} H142`} />}
        <path d={`M${output} ${middle} H${bus}`} />
        {lane.subscribers.map((subscriber, index) => {
          if (subscriber.status === "absent" || (!topic && subscriber.status === "pending")) return null;
          const y = rowY(index);
          return <g key={index} data-route={index + 1}>
            <path d={`M${bus} ${middle} V${y} H${topic ? 332 : 438}`} />
            {topic && <path d={`M398 ${y} H438`} />}
          </g>;
        })}
      </g>
      <IsometricNode x={50} y={middle} kind="caller" scale={0.8} />
      <text className="ps-node-label" x="50" y={middle + 38} textAnchor="middle">{text.publisher}</text>
      <text className="diagram-caption ps-node-label" x="50" y={middle + 52} textAnchor="middle">{lane.published}</text>
      {topic && <>
        <IsometricNode x={180} y={middle} kind="gateway" scale={0.86} />
        <text className="ps-node-label" x="180" y={middle + 38} textAnchor="middle">{text.topicName}</text>
        <text className="diagram-caption ps-node-label" x="180" y={middle + 52} textAnchor="middle">{lane.published}</text>
      </>}
      {lane.subscribers.map((subscriber, index) => {
        const y = rowY(index);
        const active = subscriber.status !== "absent";
        return (
          <g key={index} data-subscriber={index + 1} data-status={subscriber.status}
            className={subscriber.status === "absent" ? "ps-absent" : undefined}>
            {topic && active && <>
              <Subscription x={365} y={y} backlog={subscriber.backlog} />
              <text className="diagram-caption ps-node-label" x="365" y={y + 28} textAnchor="middle">{text.subscription}: {subscriber.backlog}</text>
            </>}
            <IsometricNode x={465} y={y} kind="server" scale={0.62}
              state={subscriber.status === "down" ? "bad" : subscriber.status === "pending" ? "wait" : undefined} />
            <text className="ps-node-label" x="465" y={y + 28} textAnchor="middle">S{index + 1} · {text.status[subscriber.status]}</text>
          </g>
        );
      })}
      {previous && <g key={step}>
        {topic && published > 0 && <g data-flow="publish">
          <Packets count={published} tone="wait" points={[[85, middle], [104, middle], [123, middle], [142, middle]]} />
        </g>}
        {lane.subscribers.map((subscriber, index) => {
          const y = rowY(index);
          if (topic) {
            return <g key={index}>
              {subscriber.status !== "absent" && published > 0 && <g data-flow="copy" data-subscriber={index + 1}>
                <Packets count={published} tone="wait" delay={900}
                  points={[[218, middle], [bus, middle], [bus, y], [332, y]]} />
              </g>}
              {subscriber.deliveredNow > 0 && <g data-flow="delivery" data-subscriber={index + 1}>
                <Packets count={subscriber.deliveredNow} tone="good" delay={published > 0 ? 1800 : 0}
                  points={[[398, y], [411, y], [425, y], [438, y]]} />
              </g>}
            </g>;
          }
          return <g key={index}>
            {subscriber.deliveredNow > 0 && <g data-flow="delivery" data-subscriber={index + 1}>
              <Packets count={subscriber.deliveredNow} tone="good"
                points={[[85, middle], [bus, middle], [bus, y], [438, y]]} />
            </g>}
            {subscriber.status === "down" && subscriber.lostNow > 0 && <g data-flow="failed-call" data-subscriber={index + 1}>
              <Packets count={subscriber.lostNow} tone="bad"
                points={[[85, middle], [bus, middle], [bus, y], [438, y]]} />
            </g>}
          </g>;
        })}
      </g>}
    </svg>
  );
}
