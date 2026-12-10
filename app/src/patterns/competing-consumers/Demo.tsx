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
import { consumerCopy } from "./copy";
import type { ConsumerText } from "./copy";
import { arrivalWindow, consumerModel, defaultConsumerSettings, inFlight, remaining } from "./model";
import type { ConsumerConfig, ConsumerScenario, ConsumerSettings, ConsumerState, Lane } from "./model";
import "./demo.css";

const fields = [
  { key: "consumers", min: 1, max: 6 },
  { key: "arrivals", min: 1, max: 6 },
  { key: "work", min: 1, max: 4 },
] as const satisfies readonly Omit<NumberField<keyof ConsumerSettings>, "label">[];

const defaults: ConsumerConfig = { scenario: "scale", settings: defaultConsumerSettings };
const rowPitch = 34;
const squareSize = 18;
const squareGap = 4;
const perRow = 5;

type DiagramProps = { lane: Lane; previous: Lane | null; step: number; rows: number; text: ConsumerText };

function ConsumerDiagram({ lane, previous, step, rows, text }: DiagramProps) {
  const height = Math.max(150, 24 + rows * rowPitch);
  const middle = height / 2;
  const top = middle - (lane.consumers.length * rowPitch - 6) / 2;
  const rowCenter = (index: number) => top + index * rowPitch + 14;
  const maxSquares = Math.floor((height - 20 - 46 - 26) / (squareSize + squareGap)) * perRow;
  const shown = lane.queue.slice(0, maxSquares);
  const hidden = lane.queue.length - shown.length;
  const bus = lane.consumers.length > 1 ? `M306 ${rowCenter(0)} V${rowCenter(lane.consumers.length - 1)}` : "";
  return (
    <svg className="diagram" viewBox={`0 0 500 ${height}`} aria-hidden="true" data-request-flow={rows > 1 || lane.consumers.length > 1 ? "primary" : "baseline"}>
      <path className="route" d={`M94 ${middle} H124 M276 ${middle} H306 ${bus} ${lane.consumers.map((_, index) => `M306 ${rowCenter(index)} H320`).join(" ")}`} />
      <rect className="diagram-node" x="10" y={middle - 34} width="84" height="68" rx="8" />
      <text x="52" y={middle - 6} textAnchor="middle">{text.producer}</text>
      <text className="diagram-caption" x="52" y={middle + 18} textAnchor="middle">+{lane.arrived}</text>
      <rect className="diagram-queue" x="126" y="10" width="150" height={height - 20} rx="8" />
      <text x="201" y="34" textAnchor="middle">{text.queue}</text>
      {shown.map((message, index) => (
        <rect key={message.id} className={`cc-message${message.deliveries > 0 ? " cc-retry" : ""}`}
          x={146 + (index % perRow) * (squareSize + squareGap)} y={46 + Math.floor(index / perRow) * (squareSize + squareGap)}
          width={squareSize} height={squareSize} rx="3" />
      ))}
      <text className="diagram-caption" x="201" y={height - 18} textAnchor="middle">{lane.queue.length}{hidden > 0 ? ` (+${hidden})` : ""}</text>
      {lane.consumers.map((consumer, index) => (
        <g key={index}>
          <rect className={`diagram-node cc-consumer cc-${consumer.status}`} x="320" y={top + index * rowPitch} width="150" height="28" rx="6" />
          <text className="diagram-caption" x="328" y={rowCenter(index) + 5}>
            C{index + 1} · {consumer.status === "busy" && consumer.message ? text.busy(consumer.message.id) : consumer.status === "down" ? text.down : text.idle}
          </text>
        </g>
      ))}
      {previous && <g key={step}>
        <FlowParticles count={lane.arrived} points={[[94, middle], [124, middle], [170, middle]]} tone="wait" />
        {lane.claimed.map(index => (
          <FlowParticles key={`claim-${index}`} tone="wait" points={[[276, middle], [306, middle], [306, rowCenter(index)], [320, rowCenter(index)]]} />
        ))}
        {lane.finished.map(({ consumer }) => (
          <FlowParticles key={`done-${consumer}`} tone="good" points={[[400, rowCenter(consumer)], [470, rowCenter(consumer)], [494, rowCenter(consumer)]]} />
        ))}
        {lane.returned > 0 && <FlowParticles tone="bad" points={[[320, rowCenter(0)], [306, rowCenter(0)], [276, middle], [201, middle]]} />}
      </g>}
    </svg>
  );
}

function LaneCard({ title, description, lane, previous, step, rows, text }: DiagramProps & { title: string; description: string }) {
  return (
    <Card as="section" className="panel lane" aria-label={title}>
      <h3>{title}</h3>
      <p className="muted">{description}</p>
      <ConsumerDiagram lane={lane} previous={previous} step={step} rows={rows} text={text} />
      <p>{text.thisStep}: <span className="good">{text.laneStep(lane)}</span></p>
      <dl className="metrics">
        <div><dt>{text.totalCompleted}</dt><dd className="good">{lane.completed}</dd></div>
        <div><dt>{text.waiting}</dt><dd className="wait">{lane.queue.length}</dd></div>
        <div><dt>{text.inFlight}</dt><dd className="wait">{inFlight(lane)}</dd></div>
        <div><dt>{text.redelivered}</dt><dd className={lane.redelivered > 0 ? "bad" : undefined}>{lane.redelivered}</dd></div>
        <div className="cc-handled"><dt>{text.handled}</dt><dd>{text.handledList(lane.handled)}</dd></div>
      </dl>
      <p className="particle-legend" aria-hidden="true">
        <span className="wait">● {text.legendWait}</span>
        <span className="good">● {text.legendDone}</span>
        <span className="bad">● {text.legendRetry}</span>
      </p>
    </Card>
  );
}

function observation(current: ConsumerState, scenario: ConsumerScenario): keyof ConsumerText["observations"] {
  const { step, single, group } = current;
  if (step === 0) return "idle";
  if (single.crashedNow || group.crashedNow) return "crash";
  if (group.returned > 0 || single.returned > 0) return "returned";
  if (scenario === "crash" && group.consumers[0].status === "down" && group.consumers[0].message) return "lockWait";
  if (remaining(group) === 0 && remaining(single) === 0 && step >= arrivalWindow) return "bothDone";
  if (remaining(group) === 0 && step >= arrivalWindow) return "groupDone";
  return step <= arrivalWindow ? "arriving" : "draining";
}

export function CompetingConsumersDemo({ language }: { language: Language }) {
  const text = consumerCopy[language];
  const scenarioId = useId();
  const { config, current, previous, configure, controls } = useSimulation(consumerModel, defaults);
  const { scenario, settings } = config;
  const { step, single, group } = current;
  const arrivals = Math.min(step, arrivalWindow) * settings.arrivals;
  return (
    <div className="demo cc-demo">
      <Card className="panel settings">
        <p>{text.purpose}</p>
        <div className="field">
          <Label htmlFor={scenarioId}>{text.scenario}</Label>
          <NativeSelect id={scenarioId} value={scenario}
            onChange={event => configure({ ...config, scenario: event.currentTarget.value === "crash" ? "crash" : "scale" })}>
            <NativeSelectOption value="scale">{text.scenarios.scale}</NativeSelectOption>
            <NativeSelectOption value="crash">{text.scenarios.crash}</NativeSelectOption>
          </NativeSelect>
        </div>
      </Card>
      <SettingsForm language={language} fields={fields.map(field => ({ ...field, label: text.fields[field.key] }))}
        applied={settings} defaults={defaultConsumerSettings} onApply={values => configure({ scenario, settings: values })} />
      <PlaybackControls {...controls} language={language} summary={text.summary(current)} />
      <Card className="panel traffic">
        <strong>{text.arrivals(step === 0 ? 0 : step <= arrivalWindow ? settings.arrivals : 0, arrivals)}</strong>
        <span className="muted">{text.profile(scenario, settings)}</span>
        <p className="muted">{text.assumption}</p>
      </Card>
      <div className="comparison">
        <LaneCard text={text} title={text.single} description={text.singleDescription} lane={single}
          previous={previous?.single ?? null} step={step} rows={settings.consumers} />
        <LaneCard text={text} title={text.group(settings.consumers)} description={text.groupDescription(settings.consumers)} lane={group}
          previous={previous?.group ?? null} step={step} rows={settings.consumers} />
      </div>
      <Card className="panel observation">
        <h3>{text.observationTitle}</h3>
        <p>{text.observations[observation(current, scenario)]}</p>
      </Card>
    </div>
  );
}
