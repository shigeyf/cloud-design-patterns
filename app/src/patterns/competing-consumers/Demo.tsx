import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useId } from "react";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { SettingsForm } from "../../simulation/SettingsForm";
import type { NumberField } from "../../simulation/SettingsForm";
import { useSimulation } from "../../simulation/useSimulation";
import { consumerCopy } from "./copy";
import { ConsumerScene } from "./ConsumerScene";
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
type DiagramProps = { lane: Lane; previous: Lane | null; step: number; group: boolean; text: ConsumerText };

function LaneCard({ title, description, lane, previous, step, group, text }: DiagramProps & { title: string; description: string }) {
  return (
    <Card as="section" className="panel lane" aria-label={title}>
      <h3>{title}</h3>
      <p className="muted">{description}</p>
      <ConsumerScene lane={lane} previous={previous} step={step} group={group} text={text} />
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
          previous={previous?.single ?? null} step={step} group={false} />
        <LaneCard text={text} title={text.group(settings.consumers)} description={text.groupDescription(settings.consumers)} lane={group}
          previous={previous?.group ?? null} step={step} group />
      </div>
      <Card className="panel observation">
        <h3>{text.observationTitle}</h3>
        <p>{text.observations[observation(current, scenario)]}</p>
      </Card>
    </div>
  );
}
