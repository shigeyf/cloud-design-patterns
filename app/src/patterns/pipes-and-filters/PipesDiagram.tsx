import { FlowParticles } from "../../simulation/FlowParticles";
import type { PipesText } from "./copy";
import { messageCount, pipeBacklogThreshold } from "./model";
import type { LaneState, Stage } from "./model";

const center = 160;
const pipeHeight = 34;
const rowHeight = 42;
const pitch = 96;
const sourceCenter = 19;
const doneY = 332;
const maxDots = 5;
const particleTiming = { duration: 1100, stagger: 200 };

// Longer than the last staggered particle so a step is not replaced mid-flight.
export const playbackInterval = 1800;

const pipeY = (index: number) => 44 + index * pitch;
const rowY = (index: number) => pipeY(index) + pipeHeight + 10;
const pipeCenter = (index: number) => pipeY(index) + pipeHeight / 2;
const rowCenter = (index: number) => rowY(index) + rowHeight / 2;
const arrow = (from: number, to: number) => `M${center} ${from} V${to - 1} M${center - 5} ${to - 6} L${center} ${to - 1} L${center + 5} ${to - 6}`;

function Pipe({ index, label, depth }: { index: number; label: string; depth: number }) {
  return (
    <g>
      <rect className={`diagram-queue${depth >= pipeBacklogThreshold ? " pipe-backlog" : ""}`} x="20" y={pipeY(index)} width="280" height={pipeHeight} rx="8" />
      <text className="diagram-caption" x="30" y={pipeY(index) + 22}>{label}</text>
      {Array.from({ length: messageCount }, (_, slot) => (
        <rect className={`slot${slot < depth ? " filled" : ""}`} key={slot} x={100 + slot * 20} y={pipeY(index) + 10} width="16" height="14" rx="3" />
      ))}
      <text x="290" y={pipeY(index) + 23} textAnchor="end">{depth}</text>
    </g>
  );
}

function Filter({ index, name, duration, instances, working, text }: {
  index: number; name: string; duration: number; instances: number; working: number; text: PipesText;
}) {
  const y = rowY(index);
  return (
    <g>
      <rect className={`diagram-node${working > 0 ? " filter-active" : ""}`} x="20" y={y} width="280" height={rowHeight} rx="8" />
      <text x="30" y={y + 26}>{name}</text>
      {Array.from({ length: Math.min(instances, maxDots) }, (_, dot) => (
        <circle className={`instance${dot < working ? " busy" : ""}`} key={dot} cx={128 + dot * 18} cy={y + 21} r="6" />
      ))}
      <text className="diagram-caption" x="290" y={y + 26} textAnchor="end">{text.steps(duration)}</text>
    </g>
  );
}

// The one monolithic worker is inside exactly one segment at a time.
function activeSegment(lane: LaneState, stages: readonly Stage[]) {
  const [processor] = lane.stages;
  if (processor.finished.length > 0) return stages.length - 1;
  const [job] = processor.busy;
  if (!job) return -1;
  const elapsed = stages.reduce((sum, stage) => sum + stage.duration, 0) - job.remaining;
  let passed = 0;
  return stages.findIndex(stage => (passed += stage.duration) >= elapsed);
}

export function PipesDiagram({ kind, step, lane, stages, arrived, text }: {
  kind: "monolith" | "pipeline"; step: number; lane: LaneState; stages: readonly Stage[]; arrived: number; text: PipesText;
}) {
  const pipeline = kind === "pipeline";
  const segment = pipeline ? -1 : activeSegment(lane, stages);
  const lastRow = stages.length - 1;
  const lastStage = lane.stages[lane.stages.length - 1];
  return (
    <svg className="diagram" viewBox="0 0 320 366" aria-hidden="true" data-request-flow={pipeline ? "primary" : "baseline"}>
      {!pipeline && <rect className="monolith-box" x="10" y={rowY(0) - 8} width="300" height={rowY(lastRow) + rowHeight - rowY(0) + 16} rx="12" />}
      <path className="route" d={arrow(32, pipeY(0))} />
      <path className="route" d={arrow(pipeY(0) + pipeHeight, rowY(0))} />
      {stages.slice(1).map((_, offset) => {
        const index = offset + 1;
        return pipeline ? (
          <g key={index}>
            <path className="route" d={arrow(rowY(offset) + rowHeight, pipeY(index))} />
            <path className="route" d={arrow(pipeY(index) + pipeHeight, rowY(index))} />
          </g>
        ) : (
          <g key={index}>
            <path className="route" d={arrow(rowY(offset) + rowHeight, rowY(index))} />
            <text className="diagram-caption" x="172" y={rowY(index) - 20}>{text.inProcess}</text>
          </g>
        );
      })}
      <path className="route" d={arrow(rowY(lastRow) + rowHeight, doneY)} />
      <rect className="diagram-node" x="110" y="6" width="100" height="26" rx="8" />
      <text className="diagram-caption" x={center} y="24" textAnchor="middle">{text.arrived(arrived)}</text>
      <Pipe index={0} label={pipeline ? text.pipe(1) : text.queue} depth={lane.stages[0].waiting.length} />
      {pipeline && lane.stages.slice(1).map((state, offset) => (
        <Pipe key={offset} index={offset + 1} label={text.pipe(offset + 2)} depth={state.waiting.length} />
      ))}
      {stages.map((stage, index) => (
        <Filter key={index} index={index} name={text.filters[index]} duration={stage.duration}
          instances={pipeline ? stage.instances : 1} working={pipeline ? lane.stages[index].working : Number(index === segment)} text={text} />
      ))}
      <rect className="diagram-node" x="110" y={doneY} width="100" height="26" rx="8" />
      <text className="diagram-caption" x={center} y={doneY + 18} textAnchor="middle">{text.done(lane.completed)}</text>
      <g key={step}>
        {lane.stages.map((state, index) => (
          <g key={index}>
            <FlowParticles count={state.incoming} points={[[center, index === 0 ? sourceCenter : rowCenter(index - 1)], [center, pipeCenter(index)]]} tone="wait" timing={particleTiming} />
            <FlowParticles count={state.started} points={[[center, pipeCenter(index)], [center, rowCenter(index)]]} tone="good" timing={particleTiming} />
          </g>
        ))}
        <FlowParticles count={lastStage.finished.length} points={[[center, rowCenter(lastRow)], [center, doneY + 13]]} tone="good" timing={particleTiming} />
      </g>
    </svg>
  );
}
