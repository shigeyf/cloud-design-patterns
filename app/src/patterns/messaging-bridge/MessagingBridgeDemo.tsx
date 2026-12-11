import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useId } from "react";
import type { ReactNode } from "react";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { SettingsForm } from "../../simulation/SettingsForm";
import type { NumberField } from "../../simulation/SettingsForm";
import { useSimulation } from "../../simulation/useSimulation";
import { messagingBridgeCopy } from "./copy";
import type { ObservationKey } from "./copy";
import { BridgeDiagram, DirectDiagram } from "./diagrams";
import { crashStep, defaultBridgeSettings, destinationDown, messagingBridgeModel, outageStart } from "./model";
import type { BridgeConfig, BridgeScenario, BridgeSettings, BridgeState } from "./model";
import "./demo.css";

const fields = [
  { key: "messages", min: 4, max: 10 },
  { key: "interval", min: 2, max: 8 },
  { key: "outage", min: 1, max: 5 },
] as const satisfies readonly Omit<NumberField<keyof BridgeSettings>, "label">[];

const scenarios: readonly BridgeScenario[] = ["normal", "malformed", "outage", "crash"];
const defaults: BridgeConfig = { scenario: "normal", settings: defaultBridgeSettings };
// Give the last staggered dot time to finish before replacing the step.
const playbackInterval = 2400;

function observation({ step, finished, bridge }: BridgeState, config: BridgeConfig): ObservationKey {
  if (step === 0) return "idle";
  switch (config.scenario) {
    case "normal":
      return finished ? "normalDone" : "normalRunning";
    case "malformed":
      return bridge.deadLettered > 0 ? "malformedIsolated" : "malformedWaiting";
    case "outage":
      if (step < outageStart) return "outageBefore";
      return destinationDown(step, config) ? "outageDown" : "outageDraining";
    case "crash":
      if (bridge.duplicates > 0) return "crashRedelivered";
      return step < crashStep ? "crashBefore" : "crashDown";
  }
}

type Metric = { label: string; value: ReactNode; tone?: "good" | "wait" | "bad" };

function Lane({ title, description, metrics, legend, children }: {
  title: string; description: string; metrics: readonly Metric[]; legend: readonly { tone: "good" | "wait" | "bad"; label: string }[];
  children: ReactNode;
}) {
  return (
    <Card as="section" className="panel lane" aria-label={title}>
      <h3>{title}</h3>
      <p className="muted">{description}</p>
      {children}
      <dl className="metrics">
        {metrics.map(({ label, value, tone }) => <div key={label}><dt>{label}</dt><dd className={tone}>{value}</dd></div>)}
      </dl>
      <p className="particle-legend" aria-hidden="true">
        {legend.map(({ tone, label }) => <span key={label} className={tone}>● {label}</span>)}
      </p>
    </Card>
  );
}

export function MessagingBridgeDemo({ language }: { language: Language }) {
  const text = messagingBridgeCopy[language];
  const scenarioId = useId();
  const { config, current, previous, configure, controls } = useSimulation(messagingBridgeModel, defaults, playbackInterval);
  const { scenario, settings } = config;
  const { step, direct, bridge } = current;
  const diagram = { step, animate: previous !== null, config, text };
  const bridgeDelay = bridge.delivered > 0 ? text.steps(bridge.totalDelay / bridge.delivered) : text.noDelay;
  return (
    <div className="demo bridge-demo">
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
        applied={settings} defaults={defaultBridgeSettings} onApply={values => configure({ scenario, settings: values })} />
      <PlaybackControls {...controls} language={language} summary={text.summary(current)} />
      <Card className="panel traffic">
        <span className="muted">{text.profile[scenario](settings)}</span>
        <p className="muted">{text.assumption}</p>
      </Card>
      <div className="comparison">
        <Lane title={text.direct} description={text.directDescription}
          legend={[{ tone: "good", label: text.legendSend }, { tone: "bad", label: text.legendReject }]}
          metrics={[
            { label: text.delivered, value: 0, tone: "good" },
            { label: text.undeliverable, value: direct.rejected, tone: "bad" },
            { label: text.duplicates, value: 0 },
            { label: text.pending, value: direct.pending, tone: "wait" },
            { label: text.delay, value: text.noDelay },
            { label: text.changed, value: direct.changed, tone: "bad" },
          ]}>
          <DirectDiagram lane={direct} {...diagram} />
        </Lane>
        <Lane title={text.bridge} description={text.bridgeDescription}
          legend={[{ tone: "good", label: text.legendSend }, { tone: "wait", label: text.legendRetry }, { tone: "bad", label: text.legendBad }]}
          metrics={[
            { label: text.delivered, value: bridge.delivered, tone: "good" },
            { label: text.deadLettered, value: bridge.deadLettered, tone: "bad" },
            { label: text.duplicates, value: bridge.duplicates, tone: bridge.duplicates > 0 ? "wait" : undefined },
            { label: text.pending, value: bridge.pending, tone: "wait" },
            { label: text.delay, value: bridgeDelay },
            { label: text.changed, value: bridge.changed },
          ]}>
          <BridgeDiagram lane={bridge} {...diagram} />
        </Lane>
      </div>
      <Card className="panel observation">
        <h3>{text.observationTitle}</h3>
        <p>{text.observations[observation(current, config)]({ state: current, config })}</p>
      </Card>
    </div>
  );
}
