import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useId } from "react";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { SettingsForm } from "../../simulation/SettingsForm";
import type { NumberField } from "../../simulation/SettingsForm";
import { useSimulation } from "../../simulation/useSimulation";
import { pipesCopy } from "./copy";
import type { PipesText } from "./copy";
import { defaultPipesSettings, laneStages, messageCount, pipeBacklogThreshold, pipesModel } from "./model";
import type { LaneState, PipesConfig, PipesScenario, PipesSettings, PipesState, Stage } from "./model";
import { PipesDiagram, playbackInterval } from "./PipesDiagram";
import "./demo.css";

const fields = [
  { key: "interval", min: 1, max: 4 },
  { key: "slowDuration", min: 1, max: 8 },
  { key: "slowInstances", min: 1, max: 5 },
] as const satisfies readonly Omit<NumberField<keyof PipesSettings>, "label">[];

const scenarios = ["balanced", "slowStage", "scaleOut"] as const satisfies readonly PipesScenario[];
const defaults: PipesConfig = { scenario: "slowStage", settings: defaultPipesSettings };

function observation(text: PipesText, state: PipesState, { scenario, settings }: PipesConfig) {
  const { observations } = text;
  if (state.step === 0) return observations.idle;
  if (pipesModel.isComplete?.(state)) return observations.done(state.pipeline.finishedAt ?? state.step, state.monolith.finishedAt ?? state.step);
  const depths = state.pipeline.stages.map(stage => stage.waiting.length);
  const deepest = Math.max(...depths);
  if (deepest >= pipeBacklogThreshold) {
    const filter = text.filters[depths.indexOf(deepest)];
    return scenario === "scaleOut" ? observations.stillBottleneck(filter) : observations.bottleneck(filter);
  }
  if (state.pipeline.maxDepth >= pipeBacklogThreshold) return observations.drained(state.pipeline.maxDepth);
  return scenario === "scaleOut" && settings.slowInstances > 1 && settings.slowDuration > 1 ? observations.scaledOut : observations.flowing;
}

function Lane({ kind, title, description, state, lane, previous, stages, text }: {
  kind: "monolith" | "pipeline"; title: string; description: string; state: PipesState; lane: LaneState;
  previous: LaneState | null; stages: readonly Stage[]; text: PipesText;
}) {
  const { step } = state;
  const workers = kind === "pipeline" ? stages.reduce((sum, stage) => sum + stage.instances, 0) : 1;
  const join = (values: readonly number[]) => values.join(" / ");
  const elapsed = lane.finishedAt ?? step;
  return (
    <Card as="section" className="panel lane" aria-label={title}>
      <h3>{title}</h3>
      <p className="muted">{description}</p>
      <PipesDiagram kind={kind} step={step} lane={lane} previous={previous} stages={stages} arrived={state.arrived} text={text} />
      <dl className="metrics">
        <div><dt>{text.completed}</dt><dd className="good">{lane.completed} / {messageCount}</dd></div>
        <div><dt>{text.working}</dt><dd>{join(lane.stages.map(stage => stage.working))}</dd></div>
        <div><dt>{text.depth}</dt><dd className="wait">{join(lane.stages.map(stage => stage.waiting.length))}</dd></div>
        <div><dt>{text.maxDepth}</dt><dd className="wait">{lane.maxDepth}</dd></div>
        <div><dt>{text.latency}</dt><dd>{lane.completed > 0 ? text.stepsValue(lane.latencySum / lane.completed) : text.noValue}</dd></div>
        <div><dt>{text.throughput}</dt><dd>{lane.completed > 0 ? text.rate(lane.completed / elapsed) : text.noValue}</dd></div>
        <div><dt>{text.workers}</dt><dd>{workers}</dd></div>
        <div><dt>{text.finishedAt}</dt><dd>{lane.finishedAt === null ? text.noValue : text.stepValue(lane.finishedAt)}</dd></div>
      </dl>
      <p className="particle-legend" aria-hidden="true">
        <span className="wait">● {text.entering}</span>
        <span className="good">● {text.processing}</span>
      </p>
    </Card>
  );
}

export function PipesDemo({ language }: { language: Language }) {
  const text = pipesCopy[language];
  const scenarioId = useId();
  const { config, current, previous, controls, configure } = useSimulation(pipesModel, defaults, playbackInterval);
  const { scenario, settings } = config;
  const stages = laneStages(config);
  const workers = stages.pipeline.reduce((sum, stage) => sum + stage.instances, 0);
  return (
    <div className="demo pipes-demo">
      <Card className="panel settings">
        <p>{text.purpose}</p>
        <div className="field">
          <Label htmlFor={scenarioId}>{text.scenario}</Label>
          <NativeSelect id={scenarioId} value={scenario}
            onChange={event => configure({ ...config, scenario: scenarios.find(id => id === event.currentTarget.value) ?? scenario })}>
            {scenarios.map(id => <NativeSelectOption key={id} value={id}>{text.scenarios[id]}</NativeSelectOption>)}
          </NativeSelect>
        </div>
      </Card>
      <SettingsForm language={language} fields={fields.map(field => ({ ...field, label: text.fields[field.key] }))}
        applied={settings} defaults={defaultPipesSettings} onApply={values => configure({ scenario, settings: values })} />
      <PlaybackControls {...controls} language={language} summary={text.summary(current)} />
      <Card className="panel traffic">
        <strong>{text.arrival(settings.interval)}</strong>
        <span className="muted">{text.profile(scenario, stages.pipeline)}</span>
        <p className="muted">{text.virtualNote}</p>
      </Card>
      <div className="comparison">
        <Lane kind="monolith" title={text.monolith} description={text.monolithDescription} state={current}
          lane={current.monolith} previous={previous?.monolith ?? null} stages={stages.pipeline} text={text} />
        <Lane kind="pipeline" title={text.pipeline} description={text.pipelineDescription(workers)} state={current}
          lane={current.pipeline} previous={previous?.pipeline ?? null} stages={stages.pipeline} text={text} />
      </div>
      <Card className="panel observation">
        <h3>{text.observationTitle}</h3>
        <p>{observation(text, current, config)}</p>
      </Card>
    </div>
  );
}
