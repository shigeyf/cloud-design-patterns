import type { CSSProperties } from "react";
import { IsometricNode } from "../../simulation/IsometricNode";
import type { ConsolidationCopy } from "./copy";
import type { ConsolidationConfig, Lane, Placement } from "./model";

const rowHeight = 132;
const callerX = 68;
const hostX = 410;
const rowY = (index: number) => 92 + index * rowHeight;
const percent = (value: number, capacity: number) => Math.round(100 * value / capacity);

function Packet({ path, response }: { path: string; response?: boolean }) {
  return (
    <g className={`crc-packet${response ? " crc-packet-response" : ""}`}
      data-packet={response ? "response" : "request"}
      style={{ "--crc-path": `path("${path}")` } as CSSProperties}>
      <circle r="8" />
      {response ? <path d="M-4 0l3 3 5-6" /> : <circle className="crc-glint" cx="-2.5" cy="-2.5" r="2" />}
    </g>
  );
}

export function Diagram({ lane, placement, step, config, text }: {
  lane: Lane;
  placement: Placement;
  step: number;
  config: ConsolidationConfig;
  text: ConsolidationCopy;
}) {
  const shared = placement === "shared";
  const sharedY = (rowY(0) + rowY(lane.tasks.length - 1)) / 2;
  const height = rowY(lane.tasks.length - 1) + 70;
  const unserved = lane.unservedPerStep.at(-1) ?? 0;
  return (
    <svg className="diagram crc-diagram" viewBox={`0 0 480 ${height}`} aria-hidden="true" data-request-flow={shared ? "primary" : "baseline"}>
      {lane.tasks.map((task, index) => {
        const y = rowY(index);
        const destinationY = shared ? sharedY : y;
        const request = `M112 ${y - 7} H220 L300 ${destinationY - 7} H366`;
        const response = `M366 ${destinationY + 7} H300 L220 ${y + 7} H112`;
        return (
          <g key={index} data-task={index + 1} data-demand={task.demand} data-served={task.served}>
            <path className="crc-rail crc-rail-request" d={request} />
            <path className="crc-rail crc-rail-response" d={response} />
            {step > 0 && <g key={step}>
              <Packet path={request} />
              {task.served > 0 && <Packet path={response} response />}
            </g>}
            <IsometricNode x={callerX} y={y} kind="caller" scale={1} state={task.served < task.demand ? "bad" : task.spiking ? "wait" : undefined} />
            <text x={callerX} y={y + 39} textAnchor="middle">{text.task(index + 1)}</text>
            <text className="diagram-caption" x={callerX} y={y + 57} textAnchor="middle">{task.served}/{task.demand}</text>
            {!shared && <>
              <IsometricNode x={hostX} y={y} kind="server" scale={1} state={task.served < task.demand ? "bad" : undefined} />
              <text x={hostX} y={y + 39} textAnchor="middle">{text.host("separate", index + 1)}</text>
              <text className="diagram-caption" x={hostX} y={y + 57} textAnchor="middle">{text.load(percent(lane.hostLoad[index], config.capacity))}</text>
            </>}
          </g>
        );
      })}
      {shared && <>
        <IsometricNode x={hostX} y={sharedY} kind="server" scale={1.35} state={unserved > 0 ? "bad" : undefined} />
        <text x={hostX} y={sharedY + 48} textAnchor="middle">{text.host("shared", 1)}</text>
        <text className="diagram-caption" x={hostX} y={sharedY + 66} textAnchor="middle">{text.load(percent(lane.hostLoad[0], config.capacity))}</text>
        {unserved > 0 && <text className="diagram-caption crc-unserved" x={hostX} y={sharedY + 84} textAnchor="middle">{text.unservedCaption(unserved)}</text>}
      </>}
    </svg>
  );
}
