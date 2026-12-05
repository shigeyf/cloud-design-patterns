import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useId } from "react";
import type { Language } from "../../app/language";
import { FlowParticles } from "../../simulation/FlowParticles";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { SettingsForm } from "../../simulation/SettingsForm";
import type { NumberField } from "../../simulation/SettingsForm";
import { useSimulation } from "../../simulation/useSimulation";
import { queueCopy } from "./copy";
import type { QueueText } from "./copy";
import { defaultQueueSettings, queueModel } from "./model";
import type { QueueConfig, QueueDepthSample, QueueLane, QueueSettings, QueueState } from "./model";
import "./queue.css";

const fields = [
  { key: "normal", min: 0, max: 30 },
  { key: "burst", min: 0, max: 30 },
  { key: "sustained", min: 0, max: 30 },
  { key: "capacity", min: 0, max: 40 },
  { key: "processing", min: 1, max: 20 },
] as const satisfies readonly Omit<NumberField<keyof QueueSettings>, "label">[];

const defaults: QueueConfig = { scenario: "burst", settings: defaultQueueSettings };
const particleTiming = { duration: 1500, stagger: 220 };
// Give the last staggered dot time to finish before replacing the step.
const playbackInterval = 2400;

type LaneProps = {
  lane: QueueLane; previous: QueueLane | null; step: number; arrivals: number; totalArrivals: number;
  processing: number; capacity?: number; text: QueueText;
};

function QueueDiagram({ lane, previous, step, arrivals, totalArrivals, processing, capacity, text }: LaneProps) {
  const buffered = capacity !== undefined;
  const depth = lane.waiting.length;
  const full = buffered && capacity > 0 && depth === capacity;
  const fill = buffered && capacity > 0 ? depth / capacity : 0;
  const fromQueue = Math.min(previous?.waiting.length ?? 0, lane.completed);
  const newlyWaiting = lane.waiting.filter(arrival => arrival === step).length;
  const rejectX = 151;
  return (
    <svg className="diagram" viewBox="0 0 500 161" aria-hidden="true" data-request-flow={buffered ? "primary" : "baseline"}>
      <path className="route" d="M112 78 H386 M377 72 L386 78 L377 84" />
      {buffered ? <>
        <path className="route failure-route" d={`M${rejectX} 78 V135 H361 M356 130 l10 10 m0 -10 l-10 10`} />
        <text className="diagram-caption failure-caption" x="377" y="141">{text.rejected}</text>
      </> : lane.timedOut > 0 && <>
        <path className="route failure-route" d="M438 109 V135 M433 130 l10 10 m0 -10 l-10 10" />
        <text className="diagram-caption failure-caption" x="422" y="141" textAnchor="end">{text.timedOut}</text>
      </>}
      <rect className="diagram-node queue-request-source" x="10" y="29" width="102" height="80" rx="8" />
      <text x="61" y="52" textAnchor="middle">{text.requests}</text>
      <text className="diagram-caption queue-generated" x="61" y="75" textAnchor="middle">{text.generated(arrivals)}</text>
      <text className="diagram-caption queue-total-generated" x="61" y="98" textAnchor="middle">{text.totalGenerated(totalArrivals)}</text>
      {buffered && <>
        <path className="route" d="M164 72 L173 78 L164 84" />
        <rect className={`diagram-queue${full ? " queue-full" : ""}`} x="174" y="25" width="152" height="87" rx="8" />
        <text x="250" y="48" textAnchor="middle">{text.queue}</text>
        <rect className="slot" x="196" y="58" width="108" height="12" rx="3" />
        {fill > 0 && <rect className="slot filled" x="196" y="58" width={108 * fill} height="12" rx="3" />}
        <text className="diagram-caption" x="250" y="102" textAnchor="middle">
          {depth} / {capacity}{full ? ` · ${text.full}` : ""}
        </text>
      </>}
      <rect className={`diagram-node${lane.timedOut > 0 ? " queue-worker-overloaded" : ""}`} x="386" y="47" width="104" height="62" rx="8" />
      <text x="438" y="73" textAnchor="middle">{text.worker}</text>
      <text className="diagram-caption" x="438" y="96" textAnchor="middle">{lane.timedOut > 0 ? text.overloaded : text.rate(processing)}</text>
      {previous && <g key={step}>
        <FlowParticles count={lane.completed - fromQueue} points={[[112, 78], [208, 78], [290, 78], [386, 78]]} tone="good" timing={particleTiming} />
        <FlowParticles count={fromQueue} points={[[326, 78], [386, 78]]} tone="good" timing={particleTiming} />
        <FlowParticles count={newlyWaiting} points={[[112, 78], [177, 78], [210, 62]]} tone="wait" timing={particleTiming} />
        <FlowParticles count={lane.rejected} points={[[112, 78], [rejectX, 78], [rejectX, 135], [361, 135]]} tone="bad" timing={particleTiming} />
        <FlowParticles count={lane.timedOut} points={[[112, 78], [270, 78], [438, 78], [438, 135]]} tone="bad" timing={particleTiming} />
      </g>}
    </svg>
  );
}

function averageWait(text: QueueText, wait: number, completed: number, empty = "—") {
  return completed > 0 ? text.waitValue(wait / completed) : empty;
}

function Lane({ title, lane, previous, step, arrivals, totalArrivals, processing, capacity, text }: LaneProps & { title: string }) {
  const buffered = capacity !== undefined;
  return (
    <Card as="section" className="panel lane" aria-label={title}>
      <h3>{title}</h3>
      <p className="muted">{buffered ? text.bufferedDescription(capacity) : text.directDescription}</p>
      <QueueDiagram lane={lane} previous={previous} step={step} arrivals={arrivals} totalArrivals={totalArrivals}
        processing={processing} capacity={capacity} text={text} />
      <p>{text.thisStep}: <span className={lane.timedOut > 0 ? "bad" : undefined}>{text.workerLoad(lane.dispatched, processing)}</span>
        {" · "}<span className="good">{text.completed} {lane.completed}</span>
        {" · "}<span className="bad">{buffered ? `${text.rejected} ${lane.rejected}` : `${text.timedOut} ${lane.timedOut}`}</span></p>
      <dl className="metrics">
        <div><dt>{text.totalCompleted}</dt><dd className="good">{lane.totalCompleted}</dd></div>
        <div><dt>{buffered ? text.totalRejected : text.totalTimedOut}</dt><dd className="bad">{buffered ? lane.totalRejected : lane.totalTimedOut}</dd></div>
        {buffered && <>
          <div><dt>{text.depth}</dt><dd className="wait">{lane.waiting.length}</dd></div>
          <div><dt>{text.oldest}</dt><dd className="wait">{lane.waiting.length ? text.waitValue(step - lane.waiting[0]) : "—"}</dd></div>
          <div><dt>{text.stepWait}</dt><dd className="wait">{averageWait(text, lane.completedWait, lane.completed)}</dd></div>
          <div><dt>{text.totalWait}</dt><dd className="wait">{averageWait(text, lane.totalCompletedWait, lane.totalCompleted)}</dd></div>
        </>}
      </dl>
      <p className="particle-legend" aria-hidden="true">
        <span className="good">● {text.completed}</span>
        {buffered && <span className="wait">● {text.waiting}</span>}
        <span className="bad">● {buffered ? text.rejected : text.timedOut}</span>
      </p>
    </Card>
  );
}

function DepthTrace({ samples, capacity, text }: {
  samples: readonly QueueDepthSample[]; capacity: number; text: QueueText;
}) {
  const latest = samples.at(-1);
  return (
    <Card as="figure" className="panel queue-depth-trace">
      <figcaption>
        <strong>{text.traceTitle}</strong>
        <span className="muted">{text.traceHelp(capacity)}</span>
      </figcaption>
      {latest ? <>
        <ol className="queue-depth-bars" role="list">
          {samples.map(sample => (
            <li key={sample.step}>
              <span className="sr-only">{text.traceSample(sample)}</span>
              <span className="queue-depth-track" aria-hidden="true">
                <span style={{ height: capacity > 0 ? `${sample.depth / capacity * 100}%` : 0 }} />
              </span>
              <span aria-hidden="true">{sample.depth}</span>
            </li>
          ))}
        </ol>
        <span className="muted" aria-hidden="true">{text.traceRange(samples[0].step, latest.step)}</span>
      </> : <p className="muted">{text.traceEmpty}</p>}
    </Card>
  );
}

function observation(current: QueueState, previous: QueueState | null, capacity: number): keyof QueueText["observations"] {
  if (current.step === 0) return "idle";
  if (current.direct.timedOut && capacity === 0) return "zeroCapacity";
  if (current.buffered.rejected) return "overflow";
  const depth = current.buffered.waiting.length;
  const previousDepth = previous?.buffered.waiting.length ?? 0;
  if (depth > previousDepth) return "growing";
  if (depth < previousDepth) return depth > 0 ? "draining" : "drained";
  return depth > 0 ? "steady" : "keepsUp";
}

export function QueueDemo({ language }: { language: Language }) {
  const text = queueCopy[language];
  const scenarioId = useId();
  const { config, current, previous, configure, controls } = useSimulation(queueModel, defaults, playbackInterval);
  const { scenario, settings } = config;
  const { step, arrivals, totalArrivals, direct, buffered, depthTrace } = current;
  const spokenWait = averageWait(text, buffered.completedWait, buffered.completed, text.noCompletions);
  return (
    <div className="demo queue-demo">
      <Card className="panel settings">
        <p>{text.purpose}</p>
        <div className="field">
          <Label htmlFor={scenarioId}>{text.scenario}</Label>
          <NativeSelect id={scenarioId} value={scenario}
            onChange={event => configure({ ...config, scenario: event.currentTarget.value === "sustained" ? "sustained" : "burst" })}>
            <NativeSelectOption value="burst">{text.scenarios.burst}</NativeSelectOption>
            <NativeSelectOption value="sustained">{text.scenarios.sustained}</NativeSelectOption>
          </NativeSelect>
        </div>
      </Card>
      <SettingsForm language={language} fields={fields.map(field => ({ ...field, label: text.fields[field.key] }))}
        applied={settings} defaults={defaultQueueSettings} onApply={values => configure({ scenario, settings: values })} />
      <PlaybackControls {...controls} language={language} summary={text.summary(current, spokenWait)} />
      <Card className="panel traffic">
        <strong>{text.arrivals(arrivals, totalArrivals)}</strong>
        <span className="muted">{text.processing(settings.processing)} {text.profile[scenario](settings)}</span>
        <p className="muted">{text.overloadAssumption}</p>
        <p className="muted">{text.waitDefinition}</p>
      </Card>
      <div className="comparison">
        <Lane text={text} title={text.direct} lane={direct} previous={previous?.direct ?? null} step={step}
          arrivals={arrivals} totalArrivals={totalArrivals} processing={settings.processing} />
        <Lane text={text} title={text.buffered} lane={buffered} previous={previous?.buffered ?? null} step={step}
          arrivals={arrivals} totalArrivals={totalArrivals} processing={settings.processing} capacity={settings.capacity} />
      </div>
      <Card className="panel observation">
        <h3>{text.observationTitle}</h3>
        <p>{text.observations[observation(current, previous, settings.capacity)]}</p>
      </Card>
      <DepthTrace text={text} samples={depthTrace} capacity={settings.capacity} />
    </div>
  );
}
