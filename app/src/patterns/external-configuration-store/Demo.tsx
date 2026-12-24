import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useMemo } from "react";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { useSimulation } from "../../simulation/useSimulation";
import { caption, copy, type ConfigCopy } from "./copy";
import { ConfigScene } from "./ConfigScene";
import { configModel, defaultSettings, instanceCounts, replay, scenarios } from "./model";
import type { ConfigState, Lane } from "./model";
import "./demo.css";

type LaneName = "without" | "with";

function LaneCard({ name, title, hint, states, step, text, reducedMotion }: {
  name: LaneName; title: string; hint: string; states: readonly ConfigState[]; step: number; text: ConfigCopy; reducedMotion: boolean;
}) {
  const { last, ...lanes } = states[step];
  const lane: Lane = lanes[name];
  const [sourceName, sourceVersion, sourceRole] = name === "with" ? text.withSource(lane.revisions) : text.withoutSource(lane.revisions);
  const bad = lane.target <= 0;
  const applied = last?.kind === "apply";
  const updated = lane.instances.filter(value => value === lane.target).length;
  return (
    <Card as="section" className="panel lane ecs-lane" aria-label={title}>
      <h3>{title}</h3>
      <p>{hint}</p>
      <div className="ecs-flow" data-request-flow={name === "with" ? "primary" : "baseline"}>
        <div className="ecs-scene">
          <ConfigScene name={name} lane={lane} event={last} step={step} reducedMotion={reducedMotion} />
          <div className="ecs-labels">
            <span><strong>{text.operator}</strong><small>{text.operatorRole}</small></span>
            <span><strong>{sourceName}</strong><small>{sourceVersion}</small></span>
            <span><strong>{text.instances}</strong></span>
          </div>
        </div>
        <div className={`ecs-source ecs-${name}`}>
          <strong>{sourceName} {sourceVersion}</strong>
          <code className={bad ? "bad" : undefined}>{text.setting} = {text.seconds(lane.target)}</code>
          <small>{sourceRole}</small>
        </div>
        <div className="ecs-node ecs-instances">
          <ul role="list">
            {lane.instances.map((value, index) => {
              const failing = value <= 0;
              return (
                <li key={index} className={failing ? "failing" : undefined}>
                  <span>{text.instance(index)}</span>
                  <code>{text.seconds(value)}</code>
                  <small className={failing ? "bad" : lane.touched === index ? "good" : "muted"}>
                    {failing ? text.failing : lane.touched === index ? name === "without" ? text.restarted : text.refreshed : text.current}
                  </small>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <p className="ecs-caption">
        {last ? caption(text, last, name, lane) : text.ready}
        {applied && bad && ` ${text.badNotice}`}
      </p>
      <dl className="metrics">
        <div><dt>{text.metrics[name].revisions}</dt><dd>{lane.revisions}</dd></div>
        <div><dt>{text.metrics.restarts}</dt><dd>{lane.restarts}</dd></div>
        <div><dt>{text.metrics.updated}</dt><dd>{updated} / {lane.instances.length}</dd></div>
      </dl>
      {step > 0 && <ol className="ecs-log" aria-label={text.stepLog}>
        {states.slice(1, step + 1).flatMap((entry, index) => entry.last
          ? [<li key={index}>{caption(text, entry.last, name, entry[name])}</li>] : [])}
      </ol>}
    </Card>
  );
}

export function ConfigStoreDemo({ language, reducedMotion }: { language: Language; reducedMotion: boolean }) {
  const text = copy[language];
  const { config, current, configure, controls } = useSimulation(configModel, defaultSettings, 1600);
  const states = useMemo(() => replay(config, current.step), [config, current.step]);
  const done = configModel.isComplete?.(current) ?? false;
  const summary = current.last ? caption(text, current.last, "with", current.with) : text.ready;
  return (
    <div className="demo ecs-demo">
      <Card className="panel settings">
        <p>{text.intro}</p>
        <div className="field-grid">
          <div className="field">
            <Label htmlFor="ecs-scenario">{text.scenarioLabel}</Label>
            <NativeSelect id="ecs-scenario" value={config.scenario}
              onChange={event => configure({ ...config, scenario: scenarios.find(value => value === event.currentTarget.value) ?? config.scenario })}>
              {scenarios.map(scenario => <NativeSelectOption key={scenario} value={scenario}>{text.scenarios[scenario][0]}</NativeSelectOption>)}
            </NativeSelect>
          </div>
          <div className="field">
            <Label htmlFor="ecs-instances">{text.instancesLabel}</Label>
            <NativeSelect id="ecs-instances" value={config.instances}
              onChange={event => configure({ ...config, instances: Number(event.currentTarget.value) })}>
              {instanceCounts.map(count => <NativeSelectOption key={count} value={count}>{count}</NativeSelectOption>)}
            </NativeSelect>
          </div>
        </div>
        <p className="muted">{text.scenarios[config.scenario][1]}</p>
      </Card>
      <PlaybackControls {...controls} language={language} summary={summary} />
      <div className="comparison">
        <LaneCard name="without" title={text.without} hint={text.withoutHint} states={states} step={current.step} text={text} reducedMotion={reducedMotion} />
        <LaneCard name="with" title={text.withStore} hint={text.withHint} states={states} step={current.step} text={text} reducedMotion={reducedMotion} />
      </div>
      <Card as="section" className="panel observation">
        <h3>{text.observationTitle}</h3>
        <p>{current.step === 0 ? text.observationReady : done ? text.observation(current.without.restarts, config.scenario) : text.keyPoint}</p>
      </Card>
    </div>
  );
}
