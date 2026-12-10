import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useId } from "react";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { SettingsForm } from "../../simulation/SettingsForm";
import type { NumberField } from "../../simulation/SettingsForm";
import { useSimulation } from "../../simulation/useSimulation";
import { priorityCopy } from "./copy";
import type { Facts, ObservationKey, PriorityText } from "./copy";
import { PriorityDiagram, starveAfter } from "./PriorityDiagram";
import {
  averageWait, countByPriority, defaultPrioritySettings, longestWait, priorities, priorityModel, urgentArrivalStep,
} from "./model";
import type { Message, PriorityConfig, PriorityLane, PriorityScenario, PrioritySettings, PriorityState } from "./model";
import "./demo.css";

const fields = [
  { key: "workers", min: 1, max: 10 },
  { key: "urgent", min: 1, max: 10 },
  { key: "aging", min: 1, max: 20 },
] as const satisfies readonly Omit<NumberField<keyof PrioritySettings>, "label">[];

const scenarios = ["backlog", "surge", "aging"] as const satisfies readonly PriorityScenario[];
const defaults: PriorityConfig = { scenario: "backlog", settings: defaultPrioritySettings };
// Leave time for the longest, staggered particle before the next step replaces it.
const playbackInterval = 2400;

function factsOf({ step, fifo, prioritized }: PriorityState, aging: number): Facts {
  return {
    highFifo: longestWait(fifo, "high", step),
    highPrioritized: longestWait(prioritized, "high", step),
    lowFifo: longestWait(fifo, "low", step),
    lowPrioritized: longestWait(prioritized, "low", step),
    aging,
  };
}

function observationKey(step: number, scenario: PriorityScenario): ObservationKey {
  if (step === 0) return "idle";
  if (scenario === "backlog") return step < urgentArrivalStep ? "backlogWaiting" : "backlog";
  return scenario;
}

function Lane({ title, description, lane, prioritized, arrived, step, text }: {
  title: string; description: string; lane: PriorityLane; prioritized: boolean; arrived: readonly Message[];
  step: number; text: PriorityText;
}) {
  return (
    <Card as="section" className="panel lane" aria-label={title}>
      <h3>{title}</h3>
      <p className="muted">{description}</p>
      <PriorityDiagram lane={lane} prioritized={prioritized} arrived={arrived} step={step} text={text} />
      <p>{text.laneStatus(lane, step)}</p>
      <table className="pq-table">
        <caption className="sr-only">{text.tableCaption(title)}</caption>
        <thead>
          <tr>
            <th scope="col">{text.priorityColumn}</th>
            <th scope="col">{text.queuedColumn}</th>
            <th scope="col">{text.doneColumn}</th>
            <th scope="col">{text.averageColumn}</th>
            <th scope="col">{text.longestColumn}</th>
          </tr>
        </thead>
        <tbody>
          {priorities.map(priority => {
            const stats = lane.stats[priority];
            const average = averageWait(stats);
            const longest = longestWait(lane, priority, step);
            return (
              <tr key={priority}>
                <th scope="row">{text.classes[priority]}</th>
                <td>{lane.waiting.filter(message => message.priority === priority).length}</td>
                <td className="good">{stats.completed}</td>
                <td>{average === null ? text.noAverage : average.toFixed(1)}</td>
                <td className={longest >= starveAfter ? "bad" : undefined}>{longest}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="particle-legend" aria-hidden="true">
        <span className="pq-key pq-high">{text.classes.high}</span>
        <span className="pq-key pq-normal">{text.classes.normal}</span>
        <span className="pq-key pq-low">{text.classes.low}</span>
        <span className="wait">● {text.legendArrived}</span>
        <span className="good">● {text.legendServed}</span>
      </p>
    </Card>
  );
}

export function PriorityQueueDemo({ language }: { language: Language }) {
  const text = priorityCopy[language];
  const scenarioId = useId();
  const { config, current, configure, controls } = useSimulation(priorityModel, defaults, playbackInterval);
  const { scenario, settings } = config;
  const { step, arrived, fifo, prioritized } = current;
  const facts = factsOf(current, settings.aging);
  return (
    <div className="demo priority-demo">
      <Card className="panel settings">
        <p>{text.purpose}</p>
        <div className="field">
          <Label htmlFor={scenarioId}>{text.scenario}</Label>
          <NativeSelect id={scenarioId} value={scenario}
            onChange={event => configure({ ...config, scenario: scenarios.find(id => id === event.currentTarget.value) ?? "backlog" })}>
            {scenarios.map(id => <NativeSelectOption key={id} value={id}>{text.scenarios[id]}</NativeSelectOption>)}
          </NativeSelect>
        </div>
      </Card>
      <SettingsForm language={language} fields={fields.map(field => ({ ...field, label: text.fields[field.key] }))}
        applied={settings} defaults={defaultPrioritySettings} onApply={values => configure({ scenario, settings: values })} />
      <PlaybackControls {...controls} language={language} summary={text.summary(step, facts)} />
      <Card className="panel traffic">
        <strong>{step === 0 ? text.profile[scenario](settings) : text.arrivals(countByPriority(arrived))}</strong>
        {step > 0 && <span className="muted">{text.profile[scenario](settings)}</span>}
        <p className="muted">{text.unitNote}</p>
      </Card>
      <div className="comparison">
        <Lane title={text.fifoTitle} description={text.fifoDescription} lane={fifo} prioritized={false}
          arrived={arrived} step={step} text={text} />
        <Lane title={text.priorityTitle} description={text.priorityDescription} lane={prioritized} prioritized
          arrived={arrived} step={step} text={text} />
      </div>
      <Card className="panel observation">
        <h3>{text.observationTitle}</h3>
        <p>{text.observations[observationKey(step, scenario)](facts)}</p>
      </Card>
    </div>
  );
}
