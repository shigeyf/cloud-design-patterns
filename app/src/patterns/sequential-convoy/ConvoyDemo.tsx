import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useId } from "react";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { SettingsForm } from "../../simulation/SettingsForm";
import type { NumberField } from "../../simulation/SettingsForm";
import { useSimulation } from "../../simulation/useSimulation";
import { convoyCopy, messageName } from "./copy";
import type { ConvoyText } from "./copy";
import { ConvoyDiagram, playbackInterval } from "./ConvoyDiagram";
import {
  completedCount, convoyModel, defaultConvoySettings, groupLetter, groupOf, groupProgress, laneConsumers, messageCount,
  problemMessage, seqOf, utilization,
} from "./model";
import type { ConvoyBaseline, ConvoyConfig, ConvoyScenario, ConvoySettings, ConvoyState, LaneState } from "./model";
import "./demo.css";

const fields = [
  { key: "groups", min: 2, max: 5 },
  { key: "consumers", min: 1, max: 5 },
  { key: "problemSteps", min: 3, max: 8 },
] as const satisfies readonly Omit<NumberField<keyof ConvoySettings>, "label">[];

const scenarios = ["interleaved", "slowMessage", "consumerFailure"] as const satisfies readonly ConvoyScenario[];
const baselines = ["competing", "single"] as const satisfies readonly ConvoyBaseline[];
const defaults: ConvoyConfig = { scenario: "interleaved", baseline: "competing", settings: defaultConvoySettings };

function observation(text: ConvoyText, state: ConvoyState, { scenario, baseline, settings }: ConvoyConfig) {
  const { observations } = text;
  const { groups } = settings;
  const name = (message: number) => messageName(text, groupLetter(groupOf(groups, message)), seqOf(groups, message));
  const target = problemMessage(groups);
  const group = groupLetter(groupOf(groups, target));
  if (state.step === 0) return observations.idle;
  if (convoyModel.isComplete?.(state)) {
    return observations.done(baseline, state.baseline.violations, state.baseline.finishedAt ?? state.step, state.sessions.finishedAt ?? state.step);
  }
  if (scenario === "consumerFailure" && state.sessions.finishedAt === null) {
    if (state.sessions.unsettled) return observations.held(name(target), group, state.sessions.unsettled.releaseAt - state.step);
    if (state.sessions.duplicates > 0) return observations.reprocessed(name(target), group);
  }
  if (scenario === "slowMessage" && [state.baseline, state.sessions].some(lane => lane.consumers.some(consumer => consumer.message === target))) {
    return observations.slow(baseline, name(target), group);
  }
  if (baseline === "competing" && state.baseline.violations > 0) {
    return observations.violation(state.baseline.violations, name(state.baseline.outOfOrder.indexOf(true)));
  }
  return observations.flowing;
}

function Lane({ kind, title, description, state, lane, config, text }: {
  kind: "baseline" | "sessions"; title: string; description: string; state: ConvoyState; lane: LaneState; config: ConvoyConfig; text: ConvoyText;
}) {
  const { groups } = config.settings;
  const percent = Math.round(utilization(lane, state.step) * 100);
  return (
    <Card as="section" className="panel lane" aria-label={title}>
      <h3>{title}</h3>
      <p className="muted">{description}</p>
      <ConvoyDiagram kind={kind} step={state.step} lane={lane} config={config} text={text} />
      <dl className="metrics">
        <div><dt>{text.violations}</dt><dd className={lane.violations > 0 ? "bad" : "good"}>{lane.violations}</dd></div>
        <div><dt>{text.completed}</dt><dd className="good">{completedCount(lane)} / {messageCount(groups)}</dd></div>
        <div><dt>{text.finishedAt}</dt><dd>{lane.finishedAt === null ? text.noValue : text.stepValue(lane.finishedAt)}</dd></div>
        <div><dt>{text.utilization}</dt><dd>{percent}%</dd></div>
        <div><dt>{text.progress}</dt><dd>{groupProgress(lane, groups).join(" / ")}</dd></div>
        <div><dt>{text.duplicates}</dt><dd className={lane.duplicates > 0 ? "wait" : undefined}>{lane.duplicates}</dd></div>
        <div><dt>{text.consumers}</dt><dd>{lane.consumers.length}</dd></div>
      </dl>
      <p className="particle-legend" aria-hidden="true">
        <span className="wait">● {text.dispatching}</span>
        <span className="good">● {text.settling}</span>
      </p>
    </Card>
  );
}

export function ConvoyDemo({ language }: { language: Language }) {
  const text = convoyCopy[language];
  const scenarioId = useId();
  const baselineId = useId();
  const { config, current, controls, configure } = useSimulation(convoyModel, defaults, playbackInterval);
  const { scenario, baseline, settings } = config;
  return (
    <div className="demo convoy-demo">
      <Card className="panel settings">
        <p>{text.purpose}</p>
        <div className="field-grid">
          <div className="field">
            <Label htmlFor={scenarioId}>{text.scenario}</Label>
            <NativeSelect id={scenarioId} value={scenario}
              onChange={event => configure({ ...config, scenario: scenarios.find(id => id === event.currentTarget.value) ?? scenario })}>
              {scenarios.map(id => <NativeSelectOption key={id} value={id}>{text.scenarios[id]}</NativeSelectOption>)}
            </NativeSelect>
          </div>
          <div className="field">
            <Label htmlFor={baselineId}>{text.baselineSelect}</Label>
            <NativeSelect id={baselineId} value={baseline}
              onChange={event => configure({ ...config, baseline: baselines.find(id => id === event.currentTarget.value) ?? baseline })}>
              {baselines.map(id => <NativeSelectOption key={id} value={id}>{text.baselines[id]}</NativeSelectOption>)}
            </NativeSelect>
          </div>
        </div>
      </Card>
      <SettingsForm language={language} fields={fields.map(field => ({ ...field, label: text.fields[field.key] }))}
        applied={settings} defaults={defaultConvoySettings} onApply={values => configure({ ...config, settings: values })} />
      <PlaybackControls {...controls} language={language} summary={text.summary(current)} />
      <Card className="panel traffic">
        <strong>{text.traffic(settings.groups)}</strong>
        <span className="muted">{text.profile(scenario, settings)}</span>
        <p className="muted">{text.legend}</p>
        <p className="muted">{text.virtualNote}</p>
      </Card>
      <div className="comparison">
        <Lane kind="baseline" title={text.baselineTitle[baseline]}
          description={text.baselineDescription[baseline]} state={current} lane={current.baseline} config={config} text={text} />
        <Lane kind="sessions" title={text.sessionsTitle} description={text.sessionsDescription(laneConsumers(config, "sessions"))}
          state={current} lane={current.sessions} config={config} text={text} />
      </div>
      <Card className="panel observation">
        <h3>{text.observationTitle}</h3>
        <p>{observation(text, current, config)}</p>
      </Card>
    </div>
  );
}
