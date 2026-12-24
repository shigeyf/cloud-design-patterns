import type { CSSProperties } from "react";
import { IsometricBlock } from "../../simulation/IsometricNode";
import type { PipesText } from "./copy";
import { messageCount, pipeBacklogThreshold } from "./model";
import type { LaneState, Stage } from "./model";

export const playbackInterval = 2400;

const x = 170;
const source = 20;
const output = 500;
const filterY = (index: number) => 145 + index * 140;
const filterPort = (index: number) => filterY(index) - 25;
const pipePort = (index: number) => filterY(index) - 86;
const path = (from: number, to: number) => `M${x} ${from} L${x} ${to}`;

function Packet({ from, to, count, delay, tone, event }: {
  from: number; to: number; count: number; delay: number; tone: "wait" | "good"; event: string;
}) {
  return Array.from({ length: Math.min(count, 4) }, (_, index) => (
    <circle key={index} r="6" className={`particle pipes-packet ${tone}`} data-event={event}
      style={{ offsetPath: `path('${path(from, to)}')`, animationDelay: `${delay + index * 100}ms` } satisfies CSSProperties} />
  ));
}

function Pipe({ index, depth, pipeline, text }: { index: number; depth: number; pipeline: boolean; text: PipesText }) {
  return (
    <g transform={`translate(${x} ${pipePort(index) + 10})`} className="pipes-tray"
      data-depth={depth} data-backlog={depth >= pipeBacklogThreshold}>
      <IsometricBlock u={-22} v={-17} z={0} width={44} depth={34} height={7} />
      {Array.from({ length: Math.min(depth, messageCount) }, (_, slot) => (
        <circle key={slot} className="pipes-waiting-record" cx={-19 + (slot % 4) * 11} cy={-11 + Math.floor(slot / 4) * 8} r="4" />
      ))}
      <text className="diagram-caption pipes-tray-label" x="-54" y="-10" textAnchor="end">
        {pipeline ? text.pipe(index + 1) : text.queue}
      </text>
      <text className="pipes-depth" x="-54" y="6" textAnchor="end">{depth}</text>
    </g>
  );
}

function Filter({ index, stage, working, pipeline, text }: {
  index: number; stage: Stage; working: number; pipeline: boolean; text: PipesText;
}) {
  const instances = pipeline ? stage.instances : 1;
  return (
    <g transform={`translate(${x} ${filterY(index)})`} className="pipes-filter"
      data-stage={index} data-working={working} data-instances={instances}>
      <g className="pipes-filter-base"><IsometricBlock u={-38} v={-30} z={0} width={76} depth={60} height={7} /></g>
      <IsometricBlock u={-31} v={-23} z={7} width={62} depth={46} height={24} />
      <g transform="matrix(1 .5 -1 .5 0 -31)" className="pipes-filter-top">
        <rect x="-18" y="-14" width="36" height="28" rx="3" />
        {index === 0 ? <path d="M-11 0l7 7 15-15" /> :
          index === 1 ? <path d="M-12 -6h24M-12 0h24M-12 6h24" /> :
            <path d="M-10 3h20M0 8V-8m-6 6 6-6 6 6" />}
      </g>
      <g transform="matrix(1 .5 0 1 -54 -35)" className="pipes-display">
        <rect x="4" y="3" width="40" height="13" rx="2" />
        {Array.from({ length: Math.min(instances, 5) }, (_, dot) => (
          <circle key={dot} cx={9 + dot * 7} cy="9.5" r="2.4" className={dot < working ? "busy" : ""} />
        ))}
      </g>
      <path className="pipes-machine-track" d="M0 -39 V-11" />
      <text x="77" y="-28">{text.filters[index]}</text>
      <text className="diagram-caption" x="77" y="-11">{text.steps(stage.duration)}</text>
      <text className="diagram-caption" x="77" y="5">{working} / {instances}</text>
    </g>
  );
}

// The monolith has a single worker, whose remaining time identifies its current segment.
function activeSegment(lane: LaneState, stages: readonly Stage[]) {
  const [processor] = lane.stages;
  if (processor.finished.length > 0) return stages.length - 1;
  const [job] = processor.busy;
  if (!job) return -1;
  const elapsed = stages.reduce((sum, stage) => sum + stage.duration, 0) - job.remaining;
  let passed = 0;
  return stages.findIndex(stage => (passed += stage.duration) >= elapsed);
}

export function PipesDiagram({ kind, step, lane, previous, stages, arrived, text }: {
  kind: "monolith" | "pipeline"; step: number; lane: LaneState; previous: LaneState | null;
  stages: readonly Stage[]; arrived: number; text: PipesText;
}) {
  const pipeline = kind === "pipeline";
  const segment = pipeline ? -1 : activeSegment(lane, stages);
  const previousSegment = !pipeline && previous ? activeSegment(previous, stages) : -1;
  const last = stages.length - 1;
  const lastState = lane.stages.at(-1)!;
  return (
    <svg className="diagram pipes-scene" viewBox="0 0 340 530" aria-hidden="true"
      data-request-flow={pipeline ? "primary" : "baseline"}>
      {!pipeline && <g className="pipes-chassis">
        <path className="pipes-chassis-side" d="M92 111 L108 102 L108 450 L92 459 Z" />
        <path className="pipes-chassis-front" d="M92 459 L224 459 L240 450 L108 450 Z" />
        <path className="pipes-chassis-top" d="M108 102 L240 102 L240 450 L108 450 Z" />
      </g>}
      <path className="pipes-rail" data-rail="input" d={path(source, pipePort(0))} />
      {stages.map((_, index) => (
        <g key={index}>
          {(pipeline || index === 0) && <path className="pipes-rail" data-rail={`stage-${index}`}
            d={path(pipePort(index), filterPort(index))} />}
          {index < last && <path className="pipes-rail" data-rail={`link-${index}`}
            d={path(filterPort(index), pipeline ? pipePort(index + 1) : filterPort(index + 1))} />}
        </g>
      ))}
      <path className="pipes-rail" data-rail="output" d={path(filterPort(last), output)} />
      <g transform={`translate(${x} ${source + 8})`} className="pipes-terminal">
        <IsometricBlock u={-18} v={-14} z={0} width={36} depth={28} height={10} />
      </g>
      <text className="diagram-caption" x="225" y="18">{text.arrived(arrived)}</text>
      {!pipeline && <text className="diagram-caption" x="15" y="190">{text.inProcess}</text>}
      {stages.map((stage, index) => (
        <g key={index}>
          {(pipeline || index === 0) && <Pipe index={index} depth={lane.stages[pipeline ? index : 0].waiting.length} pipeline={pipeline} text={text} />}
          <Filter index={index} stage={stage} working={pipeline ? lane.stages[index].working : Number(index === segment)}
            pipeline={pipeline} text={text} />
        </g>
      ))}
      <g transform={`translate(${x} ${output + 10})`} className="pipes-terminal">
        <IsometricBlock u={-18} v={-14} z={0} width={36} depth={28} height={10} />
      </g>
      <text className="diagram-caption" x="225" y="504">{text.done(lane.completed)}</text>
      {previous && <g key={step}>
        {lane.stages.map((state, index) => {
          const newlyStarted = Math.max(0, state.started - previous.stages[index].waiting.length);
          const from = index === 0 ? source : filterPort(index - 1);
          return <g key={index}>
            <Packet from={from} to={pipePort(index)} count={state.incoming} delay={0} tone="wait" event={`incoming-${index}`} />
            <Packet from={pipePort(index)} to={filterPort(index)} count={state.started}
              delay={newlyStarted ? 650 : 0} tone="good" event={`started-${index}`} />
          </g>;
        })}
        {!pipeline && previousSegment >= 0 && segment > previousSegment && (
          <Packet from={filterPort(previousSegment)} to={filterPort(segment)} count={1} delay={0} tone="good" event="internal" />
        )}
        <Packet from={filterPort(last)} to={output} count={lastState.finished.length}
          delay={pipeline && lastState.started ? 1300 : 650} tone="good" event="completed" />
      </g>}
    </svg>
  );
}
