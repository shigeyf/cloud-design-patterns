import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useId, type CSSProperties } from "react";
import type { Language } from "../../app/language";
import { IsometricNode } from "../../simulation/IsometricNode";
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

const sourcePort = [88, 82] as const;
const intakeFork = [121, 76] as const;
const queueIn = [174, 66] as const;
const queueOut = [226, 66] as const;
const workerPort = [334, 82] as const;
const rejection = [161, 110] as const;
const timeout = [385, 110] as const;
const intakeRoute = [sourcePort, intakeFork, queueIn] as const;
const dispatchRoute = [queueOut, [257, 74], [302, 82], workerPort] as const;
const directRoute = [sourcePort, workerPort] as const;
const rejectionBranch = [intakeFork, [121, 110], rejection] as const;
const timeoutBranch = [workerPort, timeout] as const;
const path = (points: readonly (readonly [number, number])[]) => `M${points.join(" L")}`;

function QueuePackets({ count, route, tone }: {
  count: number; route: string; tone: "good" | "wait" | "bad";
}) {
  return Array.from({ length: Math.min(count, 4) }, (_, index) => (
    <circle key={index} r="7" className={`particle ${tone} queue-packet`} style={{
      offsetPath: `path('${route}')`,
      animationDelay: `${index * particleTiming.stagger}ms`,
      animationDuration: `${particleTiming.duration}ms`,
    } satisfies CSSProperties} />
  ));
}

export function QueueDiagram({ lane, previous, step, arrivals, totalArrivals, processing, capacity, text }: LaneProps) {
  const depth = lane.waiting.length;
  const full = capacity !== undefined && capacity > 0 && depth === capacity;
  const fromQueue = Math.min(previous?.waiting.length ?? 0, lane.completed);
  const newlyWaiting = lane.waiting.filter(arrival => arrival === step).length;
  const overloaded = lane.timedOut > 0;
  return (
    <div className="queue-scene" aria-hidden="true">
      <svg className="diagram" viewBox="0 0 400 124" data-request-flow={capacity !== undefined ? "primary" : "baseline"}>
        {capacity !== undefined ? <>
          <path className="route" data-rail="intake" d={path(intakeRoute)} />
          <path className="route" data-rail="dispatch" d={path(dispatchRoute)} />
          <path className="route" d="M143 65 L154 70 L146 79" />
          <path className="route failure-route" data-rail="rejection" d={path(rejectionBranch)} />
          <path className="route failure-route" d="M156 105 l10 10 m0 -10 l-10 10" />
          <text className="diagram-caption failure-caption" x="174" y="115">{text.rejected}</text>
        </> : <>
          <path className="route" data-rail="direct" d={path(directRoute)} />
          {overloaded && <>
            <path className="route failure-route" data-rail="timeout" d={path(timeoutBranch)} />
            <path className="route failure-route" d="M380 105 l10 10 m0 -10 l-10 10" />
            <text className="diagram-caption failure-caption" x="368" y="116" textAnchor="end">{text.timedOut}</text>
          </>}
        </>}
        <path className="route" d={capacity !== undefined ? "M291 74 L299 81 L288 86" : "M289 76 L299 82 L289 88"} />
        <IsometricNode x={66} y={76} scale={1.12} kind="caller" />
        {capacity !== undefined && <IsometricNode x={200} y={76} scale={1.12} kind="queue"
          state={full ? "bad" : depth > 0 ? "wait" : undefined} />}
        <IsometricNode x={334} y={76} scale={1.12} kind="server"
          state={overloaded ? "bad" : lane.completed > 0 ? "good" : undefined} />
        {previous && <g key={step}>
          <QueuePackets count={lane.completed - fromQueue}
            route={path(capacity !== undefined ? [...intakeRoute, ...dispatchRoute] : directRoute)} tone="good" />
          <QueuePackets count={fromQueue} route={path(dispatchRoute)} tone="good" />
          <QueuePackets count={newlyWaiting} route={path(intakeRoute)} tone="wait" />
          <QueuePackets count={lane.rejected} route={path([sourcePort, ...rejectionBranch])} tone="bad" />
          <QueuePackets count={lane.timedOut} route={path([...directRoute, timeout])} tone="bad" />
        </g>}
      </svg>
      <div className="queue-scene-labels">
        <div>
          <strong>{text.requests}</strong>
          <span>{text.generated(arrivals)}</span>
          <span>{text.totalGenerated(totalArrivals)}</span>
        </div>
        {capacity !== undefined && <div>
          <strong>{text.queue}</strong>
          <span className={full ? "bad" : undefined}>{depth} / {capacity}{full ? ` · ${text.full}` : ""}</span>
          <span className="queue-scene-track" data-full={full}>
            <span style={{ width: `${capacity > 0 ? 100 * depth / capacity : 0}%` }} />
          </span>
        </div>}
        <div className="queue-scene-worker">
          <strong>{text.worker}</strong>
          <span className={overloaded ? "bad" : undefined}>{overloaded ? text.overloaded : text.rate(processing)}</span>
        </div>
      </div>
    </div>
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
