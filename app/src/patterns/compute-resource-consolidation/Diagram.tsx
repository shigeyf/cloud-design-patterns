import { FlowParticles } from "../../simulation/FlowParticles";
import type { ConsolidationCopy } from "./copy";
import type { ConsolidationConfig, Lane, Placement } from "./model";

const rowHeight = 46;
const nodeHeight = 38;
const hostX = 112;
const hostWidth = 284;
const percent = (value: number, capacity: number) => Math.round(100 * value / capacity);

export function Diagram({ lane, placement, step, config, text }: {
  lane: Lane;
  placement: Placement;
  step: number;
  config: ConsolidationConfig;
  text: ConsolidationCopy;
}) {
  const rowTop = (index: number) => 4 + index * rowHeight;
  const centerY = (index: number) => rowTop(index) + nodeHeight / 2;
  const { capacity } = config;
  const shared = placement === "shared";
  const rowsHeight = lane.tasks.length * rowHeight - 8;
  const height = shared ? Math.max(rowsHeight, 96) : rowsHeight;
  const unserved = lane.unservedPerStep.at(-1) ?? 0;
  const segmentStart = (index: number) =>
    lane.tasks.slice(0, index).reduce((sum, task) => sum + 264 * task.served / capacity, 0);
  return (
    <svg className="diagram crc-diagram" viewBox={`0 0 400 ${height + 8}`} aria-hidden="true" data-request-flow={shared ? "primary" : "baseline"}>
      {lane.tasks.map((task, index) => (
        <g key={index}>
          <path className="route" d={`M74 ${centerY(index)} H${hostX}`} />
          <rect className={`diagram-node${task.spiking ? " crc-spike" : ""}${task.served < task.demand ? " crc-short" : ""}`}
            x="4" y={rowTop(index)} width="70" height={nodeHeight} rx="8" />
          <text x="39" y={rowTop(index) + 17} textAnchor="middle">{`T${index + 1}`}</text>
          <text className="diagram-caption" x="39" y={rowTop(index) + 33} textAnchor="middle">{task.demand}</text>
        </g>
      ))}
      {shared
        ? <>
            <rect className="diagram-node crc-host" x={hostX} y="4" width={hostWidth} height={height} rx="8" />
            <text x={hostX + 10} y="28">{text.host("shared", 1)}</text>
            <rect className="slot" x={hostX + 10} y="38" width="264" height="22" rx="4" />
            {lane.tasks.map((task, index) => {
              const width = 264 * task.served / capacity;
              const x = hostX + 10 + segmentStart(index);
              return width > 0 && (
                <g key={index}>
                  <rect className={`crc-segment crc-segment-${index % 6}`} x={x} y="38" width={width} height="22" />
                  {width >= 24 && <text className="crc-segment-label" x={x + width / 2} y="54" textAnchor="middle">{`T${index + 1}`}</text>}
                </g>
              );
            })}
            <text className="diagram-caption" x={hostX + 10} y="82">{text.load(percent(lane.hostLoad[0], capacity))}</text>
            {unserved > 0 && (
              <text className="diagram-caption crc-unserved" x={hostX + hostWidth - 10} y="82" textAnchor="end">
                {text.unservedCaption(unserved)}
              </text>
            )}
          </>
        : lane.tasks.map((_, index) => (
            <g key={index}>
              <rect className="diagram-node crc-host" x={hostX} y={rowTop(index)} width={hostWidth} height={nodeHeight} rx="8" />
              <text x={hostX + 10} y={rowTop(index) + 25}>{text.host("separate", index + 1)}</text>
              <rect className="slot" x="204" y={rowTop(index) + 12} width="130" height="14" rx="3" />
              <rect className="crc-fill" x="204" y={rowTop(index) + 12} width={130 * lane.hostLoad[index] / capacity} height="14" rx="3" />
              <text className="diagram-caption" x={hostX + hostWidth - 8} y={rowTop(index) + 25} textAnchor="end">
                {`${percent(lane.hostLoad[index], capacity)}%`}
              </text>
            </g>
          ))}
      <g key={step}>
        {lane.tasks.map((task, index) => (
          <FlowParticles key={index} count={Math.max(1, Math.round(task.demand / 25))} tone={task.served < task.demand ? "bad" : "good"}
            points={[[76, centerY(index)], [88, centerY(index)], [100, centerY(index)], [hostX, centerY(index)]]} />
        ))}
      </g>
    </svg>
  );
}
