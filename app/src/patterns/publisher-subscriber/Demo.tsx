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
const rowPitch = 34;
const scenarios = ["steady", "slow", "add"] as const satisfies readonly PubSubScenario[];

type LaneProps = { lane: PubSubLane; previous: PubSubLane | null; step: number; published: number; text: PubSubText };

function PubSubDiagram({ lane, previous, step, published, text, topic }: LaneProps & { topic: boolean }) {
  const rows = lane.subscribers.length;
  const height = Math.max(150, 24 + rows * rowPitch);
  const middle = height / 2;
  const top = middle - (rows * rowPitch - 6) / 2;
  const rowCenter = (index: number) => top + index * rowPitch + 14;
  const busX = topic ? 212 : 210;
  const targetX = topic ? 240 : 320;
  const publisherRight = topic ? 80 : 94;
  const firstOut = topic ? 190 : publisherRight;
  const bus = rows > 1 ? `M${busX} ${rowCenter(0)} V${rowCenter(rows - 1)}` : "";
  return (
    <svg className="diagram" viewBox={`0 0 500 ${height}`} aria-hidden="true" data-request-flow={topic ? "primary" : "baseline"}>
      <path className="route" d={`M${publisherRight} ${middle} H${topic ? 100 : busX} M${firstOut} ${middle} H${busX} ${bus}`} />
      {lane.subscribers.map((subscriber, index) => subscriber.status !== "absent" && (
        <path key={index} className={`route${subscriber.lostNow > 0 ? " failure-route" : ""}`}
          d={`M${busX} ${rowCenter(index)} H${targetX}${topic ? " M310 " + rowCenter(index) + " H320" : ""}`} />
      ))}
      <rect className="diagram-node" x="10" y={middle - 34} width={topic ? 70 : 84} height="68" rx="8" />
      <text x={topic ? 45 : 52} y={middle - 6} textAnchor="middle" className="ps-small">{text.publisher}</text>
      <text className="diagram-caption" x={topic ? 45 : 52} y={middle + 18} textAnchor="middle">+{published}</text>
      {topic && <>
        <rect className="diagram-queue" x="100" y={middle - 34} width="90" height="68" rx="8" />
        <text x="145" y={middle - 6} textAnchor="middle" className="ps-small">{text.topicName}</text>
        <text className="diagram-caption" x="145" y={middle + 18} textAnchor="middle">{lane.published}</text>
      </>}
      {lane.subscribers.map((subscriber, index) => {
        const y = top + index * rowPitch;
        return (
          <g key={index} className={`ps-row ps-${subscriber.status}`}>
            {topic && subscriber.status !== "absent" && <>
              <rect className="diagram-queue" x="240" y={y} width="70" height="28" rx="6" />
              <text className="diagram-caption" x="275" y={rowCenter(index) + 5} textAnchor="middle">{subscriber.backlog}</text>
            </>}
            <rect className="diagram-node ps-subscriber" x="320" y={y} width="170" height="28" rx="6" />
            <text className="diagram-caption" x="328" y={rowCenter(index) + 5}>S{index + 1} · {text.status[subscriber.status]}</text>
          </g>
        );
      })}
      {previous && <g key={step}>
        {topic ? <>
          <FlowParticles count={published} tone="wait" points={[[80, middle], [100, middle], [145, middle]]} />
          {lane.subscribers.map((subscriber, index) => subscriber.status !== "absent" && published > 0 && (
            <FlowParticles key={`copy-${index}`} count={published} tone="wait" points={[[190, middle], [busX, middle], [busX, rowCenter(index)], [targetX, rowCenter(index)]]} />
          ))}
          {lane.subscribers.map((subscriber, index) => subscriber.deliveredNow > 0 && (
            <FlowParticles key={`delivered-${index}`} count={subscriber.deliveredNow} tone="good" points={[[310, rowCenter(index)], [320, rowCenter(index)], [400, rowCenter(index)]]} />
          ))}
        </> : lane.subscribers.map((subscriber, index) => (
          <g key={index}>
            <FlowParticles count={subscriber.deliveredNow} tone="good" points={[[94, middle], [busX, middle], [busX, rowCenter(index)], [400, rowCenter(index)]]} />
            <FlowParticles count={subscriber.lostNow} tone="bad" points={[[94, middle], [busX, middle], [busX, rowCenter(index)], [270, rowCenter(index)]]} />
          </g>
        ))}
      </g>}
    </svg>
  );
}

function LaneCard({ title, description, topic, ...props }: LaneProps & { title: string; description: string; topic: boolean }) {
  const { lane, text } = props;
  const delivered = lane.subscribers.reduce((sum, { delivered: count }) => sum + count, 0);
  const lost = lane.subscribers.reduce((sum, { lost: count }) => sum + count, 0);
  const waiting = lane.subscribers.reduce((sum, { backlog }) => sum + backlog, 0);
  return (
    <Card as="section" className="panel lane" aria-label={title}>
      <h3>{title}</h3>
      <p className="muted">{description}</p>
      <PubSubDiagram {...props} topic={topic} />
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
  const { config, current, previous, configure, controls } = useSimulation(pubSubModel, defaults);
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
