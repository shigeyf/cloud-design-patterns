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
import { replyCopy } from "./copy";
import type { ReplyText } from "./copy";
import { defaultReplySettings, finishStep, horizon, replyModel, sendStep, syncHeld, timeoutStep } from "./model";
import type { AsyncLogKind, AsyncState, ReplyConfig, ReplyScenario, ReplySettings, ReplyState, SyncLogKind, SyncState } from "./model";
import "./demo.css";

const fields = [
  { key: "processing", min: 1, max: 12 },
  { key: "timeout", min: 1, max: 8 },
  { key: "interval", min: 1, max: 4 },
] as const satisfies readonly Omit<NumberField<keyof ReplySettings>, "label">[];

const defaults: ReplyConfig = { scenario: "success", settings: defaultReplySettings };
const left = 10;
const right = 490;
const requestY = 24;
const responseY = 46;

type Kind = "sync" | "async";
type DiagramProps = { kind: Kind; current: ReplyState; previous: ReplyState | null; config: ReplyConfig; text: ReplyText };

const tone = (kind: SyncLogKind | AsyncLogKind) =>
  kind === "response" || kind === "done" || kind === "accepted" ? "good" : kind === "running" ? "wait" : "bad";

function ReplyDiagram({ kind, current, previous, config, text }: DiagramProps) {
  const { step } = current;
  const span = horizon(config);
  const x = (value: number) => left + ((value - 1) * (right - left)) / (span - 1);
  const finish = finishStep(config);
  const failing = config.scenario === "failure";
  const lane = current[kind];
  const entry = previous && lane.log.find(item => item.step === step);
  const workEnd = Math.max(sendStep, Math.min(step, finish));
  const connectionEnd = kind === "sync" ? (current.sync.endedAt ?? step) : step;
  const ticks = Array.from({ length: span }, (_, index) => index + 1).filter(value => span <= 10 || (value - 1) % 2 === 0);
  const route = `M130 ${requestY} H370 M130 ${responseY} H370`;
  const showConnection = step >= sendStep;
  return (
    <svg className="diagram" viewBox="0 0 500 216" aria-hidden="true" data-request-flow={kind === "async" ? "primary" : "baseline"}>
      <path className="route" d={route} />
      <rect className="diagram-node" x="10" y="6" width="120" height="58" rx="8" />
      <text x="70" y="41" textAnchor="middle">{text.client}</text>
      <rect className="diagram-node" x="370" y="6" width="120" height="58" rx="8" />
      <text x="430" y="41" textAnchor="middle">{text.server}</text>
      <text className="diagram-caption" x="10" y="98">{text.connection}</text>
      <rect className="ar-track" x={left} y="104" width={right - left} height="16" rx="3" />
      <text className="diagram-caption" x="10" y="142">{text.work}</text>
      <rect className="ar-track" x={left} y="148" width={right - left} height="16" rx="3" />
      {showConnection && kind === "sync" && (
        <rect className={`ar-bar ar-${current.sync.status === "waiting" ? "wait" : current.sync.status === "done" ? "good" : "bad"}`}
          x={x(sendStep)} y="104" width={Math.max(4, x(connectionEnd) - x(sendStep))} height="16" rx="3" />
      )}
      {kind === "async" && current.async.log.map(item => (
        <rect key={item.step} className={`ar-bar ar-${item.kind === "running" ? "wait" : tone(item.kind) === "good" ? "good" : "bad"}`}
          x={x(item.step) - 3} y="104" width="6" height="16" rx="2" />
      ))}
      {step >= sendStep && (
        <rect className={`ar-bar ar-${step < finish ? "wait" : failing ? "bad" : "good"}`}
          x={x(sendStep)} y="148" width={Math.max(4, x(workEnd) - x(sendStep))} height="16" rx="3" />
      )}
      {kind === "sync" && <line className="ar-timeout" x1={x(timeoutStep(config))} x2={x(timeoutStep(config))} y1="100" y2="124" />}
      <path className="route" d={`M${left} 178 H${right}`} />
      {ticks.map(value => (
        <text key={value} className="diagram-caption" x={x(value)} y="204" textAnchor="middle">{value}</text>
      ))}
      {step >= sendStep && <line className="ar-marker" x1={x(step)} x2={x(step)} y1="98" y2="182" />}
      {entry && <g key={step}>
        {kind === "sync" && entry.kind === "send" && <FlowParticles tone="wait" points={[[130, requestY], [250, requestY], [370, requestY]]} />}
        {kind === "sync" && (entry.kind === "response" || entry.kind === "failure") && (
          <FlowParticles tone={tone(entry.kind)} points={[[370, responseY], [250, responseY], [130, responseY]]} />
        )}
        {kind === "sync" && entry.kind === "orphan" && <FlowParticles tone="bad" points={[[370, responseY], [310, responseY], [250, responseY]]} />}
        {kind === "async" && <>
          <FlowParticles tone="wait" points={[[130, requestY], [250, requestY], [370, requestY]]} />
          <FlowParticles tone={tone(entry.kind)} points={[[370, responseY], [250, responseY], [130, responseY]]} />
        </>}
      </g>}
    </svg>
  );
}

function syncOutcome(state: SyncState, text: ReplyText) {
  return state.status === "idle" ? text.none : text.syncStatus[state.status];
}

function asyncOutcome(state: AsyncState, text: ReplyText) {
  return state.status === "idle" ? text.none : text.asyncStatus[state.status];
}

function LaneCard({ kind, title, description, current, previous, config, text }: DiagramProps & { title: string; description: string }) {
  const { step } = current;
  const lane = current[kind];
  const log = lane.log.filter(item => item.step === step);
  const failed = kind === "sync" ? current.sync.status === "failed" || current.sync.status === "timedOut" : current.async.status === "failed";
  const known = kind === "sync" ? (["done", "failed"].includes(current.sync.status) ? current.sync.endedAt : null) : current.async.knownAt;
  const held = kind === "sync" ? syncHeld(current.sync, step) : 0;
  const describe = (item: (typeof lane.log)[number]) => kind === "sync" ? text.syncLog[item.kind as SyncLogKind] : text.asyncLog[item.kind as AsyncLogKind](config.settings.interval);
  return (
    <Card as="section" className="panel lane" aria-label={title}>
      <h3>{title}</h3>
      <p className="muted">{description}</p>
      <ReplyDiagram kind={kind} current={current} previous={previous} config={config} text={text} />
      <p>{text.thisStep}: <span className={log.length === 0 ? "muted" : log.some(item => tone(item.kind) === "bad") ? "bad" : "good"}>
        {log.length === 0 ? text.noEvent : log.map(describe).join(" / ")}
      </span></p>
      <dl className="metrics">
        <div><dt>{text.requests}</dt><dd>{lane.requests}</dd></div>
        <div><dt>{text.held}</dt><dd className={held > 0 ? "wait" : "good"}>{text.steps(held)}</dd></div>
        <div><dt>{text.outcome}</dt><dd className={failed ? "bad" : lane.status === "done" ? "good" : "wait"}>{kind === "sync" ? syncOutcome(current.sync, text) : asyncOutcome(current.async, text)}</dd></div>
        <div><dt>{text.knownAt}</dt><dd>{known === null ? text.none : known}</dd></div>
      </dl>
      <details className="ar-log" open={lane.log.length > 0}>
        <summary>{text.logTitle}</summary>
        <ol>{lane.log.map(item => <li key={`${item.step}-${item.kind}`} className={tone(item.kind) === "bad" ? "bad" : undefined}>{text.logLine(item.step, describe(item))}</li>)}</ol>
      </details>
      <p className="particle-legend" aria-hidden="true">
        <span className="wait">● {text.legendWait}</span>
        <span className="good">● {text.legendDone}</span>
        <span className="bad">● {text.legendFail}</span>
      </p>
    </Card>
  );
}

function observation(current: ReplyState): keyof ReplyText["observations"] {
  const { step, sync, async } = current;
  if (step === 0) return "idle";
  const done = async.knownAt !== null;
  if (done) return sync.status === "timedOut" ? "finishedAfterTimeout" : "finishedInTime";
  if (sync.status === "timedOut") return "timeout";
  return async.requests > 1 ? "polling" : "waiting";
}

export function AsynchronousRequestReplyDemo({ language }: { language: Language }) {
  const text = replyCopy[language];
  const scenarioId = useId();
  const { config, current, previous, configure, controls } = useSimulation(replyModel, defaults, 1500);
  const { scenario, settings } = config;
  return (
    <div className="demo ar-demo">
      <Card className="panel settings">
        <p>{text.purpose}</p>
        <div className="field">
          <Label htmlFor={scenarioId}>{text.scenario}</Label>
          <NativeSelect id={scenarioId} value={scenario}
            onChange={event => configure({ ...config, scenario: (event.currentTarget.value === "failure" ? "failure" : "success") satisfies ReplyScenario })}>
            <NativeSelectOption value="success">{text.scenarios.success}</NativeSelectOption>
            <NativeSelectOption value="failure">{text.scenarios.failure}</NativeSelectOption>
          </NativeSelect>
        </div>
      </Card>
      <SettingsForm language={language} fields={fields.map(field => ({ ...field, label: text.fields[field.key] }))}
        applied={settings} defaults={defaultReplySettings} onApply={values => configure({ scenario, settings: values })} />
      <PlaybackControls {...controls} language={language} summary={text.summary(current)} />
      <Card className="panel traffic">
        <span className="muted">{text.profile(scenario, settings)}</span>
        <p className="muted">{text.assumption}</p>
      </Card>
      <div className="comparison">
        <LaneCard kind="sync" text={text} title={text.sync} description={text.syncDescription} current={current} previous={previous} config={config} />
        <LaneCard kind="async" text={text} title={text.async} description={text.asyncDescription} current={current} previous={previous} config={config} />
      </div>
      <Card className="panel observation">
        <h3>{text.observationTitle}</h3>
        <p>{text.observations[observation(current)]}</p>
      </Card>
    </div>
  );
}
