import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useId, useState } from "react";
import type { ReactNode } from "react";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { SettingsForm } from "../../simulation/SettingsForm";
import type { NumberField } from "../../simulation/SettingsForm";
import { useSimulation } from "../../simulation/useSimulation";
import { choreographyCopy } from "./copy";
import type { ChoreographyText, ObservationKey } from "./copy";
import { BusDiagram, ControllerDiagram } from "./diagrams";
import { EventTrace } from "./EventTrace";
import { choreographyModel, defaultChoreographySettings, notificationAddedAt, outageStart } from "./model";
import type { ChoreographyConfig, ChoreographyScenario, ChoreographySettings, ChoreographyState, LaneState } from "./model";
import "./demo.css";

const fields = [
  { key: "orders", min: 1, max: 8 },
  { key: "duration", min: 1, max: 3 },
  { key: "outage", min: 1, max: 8 },
] as const satisfies readonly Omit<NumberField<keyof ChoreographySettings>, "label">[];

const scenarios: readonly ChoreographyScenario[] = ["normal", "outage", "newParticipant"];
const defaults: ChoreographyConfig = { scenario: "normal", settings: defaultChoreographySettings };
// Give the last staggered dot time to finish before replacing the step.
const playbackInterval = 2400;

function observation({ step, finished, choreographed }: ChoreographyState, { scenario, settings }: ChoreographyConfig): ObservationKey {
  if (step === 0) return "idle";
  if (scenario === "normal") return finished ? "normalDone" : "normalRunning";
  if (scenario === "newParticipant") return step < notificationAddedAt ? "addPending" : "added";
  if (!choreographed.log.some(entry => entry.kind === "held")) {
    return step >= outageStart + settings.outage ? "outageMissed" : "outageBefore";
  }
  return choreographed.waiting > 0 ? "outageActive" : "outageResumed";
}

function Lane({ title, description, lane, text, children, legend }: {
  title: string; description: string; lane: LaneState; text: ChoreographyText;
  children: ReactNode; legend: readonly ("good" | "wait" | "bad")[];
}) {
  const average = lane.completed > 0 ? text.steps(lane.totalSteps / lane.completed) : text.noAverage;
  const legendText = { good: text.legendSuccess, wait: text.legendWait, bad: text.legendFailure };
  return (
    <Card as="section" className="panel lane" aria-label={title}>
      <h3>{title}</h3>
      <p className="muted">{description}</p>
      {children}
      <dl className="metrics">
        <div><dt>{text.completed}</dt><dd className="good">{lane.completed}</dd></div>
        <div><dt>{text.stopped}</dt><dd className="bad">{lane.stopped}</dd></div>
        <div><dt>{text.waiting}</dt><dd className="wait">{lane.waiting}</dd></div>
        <div><dt>{text.average}</dt><dd>{average}</dd></div>
        <div><dt>{text.messages}</dt><dd>{lane.messages}</dd></div>
        <div><dt>{text.changed}</dt><dd className={lane.changed > 0 ? "bad" : undefined}>{lane.changed}</dd></div>
      </dl>
      <p className="particle-legend" aria-hidden="true">
        {legend.map(tone => <span key={tone} className={tone}>● {legendText[tone]}</span>)}
      </p>
    </Card>
  );
}

export function ChoreographyDemo({ language }: { language: Language }) {
  const text = choreographyCopy[language];
  const scenarioId = useId();
  const [filter, setFilter] = useState<number | null>(null);
  const { config, current, previous, configure, controls } = useSimulation(choreographyModel, defaults, playbackInterval);
  const { scenario, settings } = config;
  const { step, orchestrated, choreographed } = current;
  const diagram = { step, animate: previous !== null, config, text };
  return (
    <div className="demo choreo-demo">
      <Card className="panel settings">
        <p>{text.purpose}</p>
        <div className="field">
          <Label htmlFor={scenarioId}>{text.scenario}</Label>
          <NativeSelect id={scenarioId} value={scenario}
            onChange={event => {
              const next = scenarios.find(id => id === event.currentTarget.value);
              if (next) configure({ ...config, scenario: next });
            }}>
            {scenarios.map(id => <NativeSelectOption key={id} value={id}>{text.scenarios[id]}</NativeSelectOption>)}
          </NativeSelect>
        </div>
      </Card>
      <SettingsForm language={language} fields={fields.map(field => ({ ...field, label: text.fields[field.key] }))}
        applied={settings} defaults={defaultChoreographySettings} onApply={values => configure({ scenario, settings: values })} />
      <PlaybackControls {...controls} language={language} summary={text.summary(current)} />
      <Card className="panel traffic">
        <span className="muted">{text.profile[scenario](settings)}</span>
        <p className="muted">{text.assumption}</p>
      </Card>
      <div className="comparison">
        <Lane title={text.orchestrated} description={text.orchestratedDescription} lane={orchestrated} text={text} legend={["good", "bad"]}>
          <ControllerDiagram lane={orchestrated} {...diagram} />
        </Lane>
        <Lane title={text.choreographed} description={text.choreographedDescription} lane={choreographed} text={text} legend={["good", "wait"]}>
          <BusDiagram lane={choreographed} {...diagram} />
        </Lane>
      </div>
      <Card className="panel observation">
        <h3>{text.observationTitle}</h3>
        <p>{text.observations[observation(current, config)]({ state: current, config })}</p>
      </Card>
      <EventTrace log={choreographed.log} orders={settings.orders} text={text}
        filter={filter !== null && filter <= settings.orders ? filter : null} onFilter={setFilter} />
    </div>
  );
}
