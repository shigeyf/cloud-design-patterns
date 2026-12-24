import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useId } from "react";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { SettingsForm } from "../../simulation/SettingsForm";
import type { NumberField } from "../../simulation/SettingsForm";
import { useSimulation } from "../../simulation/useSimulation";
import { PubSubScene } from "./PubSubScene";
import { pubSubCopy } from "./copy";
import type { PubSubText } from "./copy";
import { defaultPubSubSettings, downFrom, downTo, joinStep, publishWindow, pubSubModel, redeploySteps } from "./model";
import type { PubSubConfig, PubSubLane, PubSubScenario, PubSubSettings, PubSubState } from "./model";
import "./demo.css";

const fields = [
  { key: "subscribers", min: 2, max: 5 },
  { key: "events", min: 1, max: 3 },
] as const satisfies readonly Omit<NumberField<keyof PubSubSettings>, "label">[];

const defaults: PubSubConfig = { scenario: "steady", settings: defaultPubSubSettings };
const scenarios = ["steady", "slow", "add"] as const satisfies readonly PubSubScenario[];

type LaneProps = { lane: PubSubLane; previous: PubSubLane | null; step: number; published: number; text: PubSubText };

function LaneCard({ title, description, topic, ...props }: LaneProps & { title: string; description: string; topic: boolean }) {
  const { lane, text } = props;
  const delivered = lane.subscribers.reduce((sum, { delivered: count }) => sum + count, 0);
  const lost = lane.subscribers.reduce((sum, { lost: count }) => sum + count, 0);
  const waiting = lane.subscribers.reduce((sum, { backlog }) => sum + backlog, 0);
  return (
    <Card as="section" className="panel lane" aria-label={title}>
      <h3>{title}</h3>
      <p className="muted">{description}</p>
      <PubSubScene {...props} topic={topic} />
      <p>{text.thisStep}: <span className="good">{text.laneStep(lane, topic)}</span></p>
      <dl className="metrics">
        <div><dt>{text.calls}</dt><dd className={topic ? "good" : "wait"}>{lane.calls}</dd></div>
        <div><dt>{text.changes}</dt><dd className={lane.changes > 0 ? "bad" : undefined}>{lane.changes}</dd></div>
        <div><dt>{text.delivered}</dt><dd className="good">{delivered}</dd></div>
        <div><dt>{topic ? text.backlog : text.undelivered}</dt><dd className={topic ? "wait" : lost > 0 ? "bad" : undefined}>{topic ? waiting : lost}</dd></div>
      </dl>
      <ul className="ps-subscribers">
        {lane.subscribers.map((subscriber, index) => (
          <li key={index}>{text.subscriberLine(subscriber, index, topic, text.status[subscriber.status])}</li>
        ))}
      </ul>
      <p className="particle-legend" aria-hidden="true">
        <span className="wait">● {text.legendPublished}</span>
        <span className="good">● {text.legendDelivered}</span>
        {!topic && <span className="bad">● {text.legendMissed}</span>}
      </p>
    </Card>
  );
}

function observation({ step, topic }: PubSubState, scenario: PubSubScenario): keyof PubSubText["observations"] {
  if (step === 0) return "idle";
  if (step >= publishWindow && topic.subscribers.every(({ backlog }) => backlog === 0)) return "finished";
  if (scenario === "slow") return step < downFrom ? "steady" : step <= downTo ? "down" : "recovered";
  if (scenario === "add") return step < joinStep ? "steady" : step < joinStep + redeploySteps ? "joinPending" : "joined";
  return "steady";
}

export function PublisherSubscriberDemo({ language }: { language: Language }) {
  const text = pubSubCopy[language];
  const scenarioId = useId();
  const { config, current, previous, configure, controls } = useSimulation(pubSubModel, defaults, 3000);
  const { scenario, settings } = config;
  const { step, published, direct, topic } = current;
  return (
    <div className="demo ps-demo">
      <Card className="panel settings">
        <p>{text.purpose}</p>
        <div className="field">
          <Label htmlFor={scenarioId}>{text.scenario}</Label>
          <NativeSelect id={scenarioId} value={scenario}
            onChange={event => configure({ ...config, scenario: scenarios.find(value => value === event.currentTarget.value) ?? "steady" })}>
            {scenarios.map(value => <NativeSelectOption key={value} value={value}>{text.scenarios[value]}</NativeSelectOption>)}
          </NativeSelect>
        </div>
      </Card>
      <SettingsForm language={language} fields={fields.map(field => ({ ...field, label: text.fields[field.key] }))}
        applied={settings} defaults={defaultPubSubSettings} onApply={values => configure({ scenario, settings: values })} />
      <PlaybackControls {...controls} language={language} summary={text.summary(current)} />
      <Card className="panel traffic">
        <strong>{text.publishedNow(published, direct.published)}</strong>
        <span className="muted">{text.profile(scenario, settings)}</span>
        <p className="muted">{text.assumption}</p>
      </Card>
      <div className="comparison">
        <LaneCard text={text} title={text.direct} description={text.directDescription} lane={direct}
          previous={previous?.direct ?? null} step={step} published={published} topic={false} />
        <LaneCard text={text} title={text.topic} description={text.topicDescription} lane={topic}
          previous={previous?.topic ?? null} step={step} published={published} topic />
      </div>
      <Card className="panel observation">
        <h3>{text.observationTitle}</h3>
        <p>{text.observations[observation(current, scenario)]}</p>
      </Card>
    </div>
  );
}
