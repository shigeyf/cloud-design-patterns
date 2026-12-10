import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useMemo } from "react";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { useSimulation } from "../../simulation/useSimulation";
import { caption, copy, type EdgeCopy } from "./copy";
import { defaultSettings, edgeModel, outages, replay, scenarios } from "./model";
import type { EdgeEvent, EdgeState, Lane } from "./model";
import "./demo.css";

type Tone = "good" | "bad" | "wait";
type LaneName = "without" | "with";

/** The hop is only used when the device actually talks to the cloud (or tries to). */
function hopTone(event: EdgeEvent | null, name: LaneName): Tone | undefined {
  switch (event) {
    case "online": case "up": case "sync": return "good";
    case "down": return "bad";
    case "reboot": case "work": return name === "without" ? "bad" : undefined;
    default: return undefined;
  }
}

function Hop({ tone, down, step }: { tone?: Tone; down: boolean; step: number }) {
  return (
    <span className={`ewc-hop${down ? " down" : ""}${tone ? ` active ${tone}` : ""}`} aria-hidden="true">
      {tone && <i key={step} className={`ewc-chip ${tone}`} />}
    </span>
  );
}

function LaneCard({ name, title, hint, states, step, text }: {
  name: LaneName; title: string; hint: string; states: readonly EdgeState[]; step: number; text: EdgeCopy;
}) {
  const { last, ...lanes } = states[step];
  const lane: Lane = lanes[name];
  const staleConfig = lane.applied !== null && lane.applied !== lane.cloud;
  const status = lane.running ? text.running : step === 0 ? text.idle : text.stopped;
  return (
    <Card as="section" className="panel lane ewc-lane" aria-label={title}>
      <h3>{title}</h3>
      <p>{hint}</p>
      <div className="ewc-flow" data-request-flow={name === "with" ? "primary" : "baseline"}>
        <div className="ewc-node">
          <strong>{text.cloud}</strong>
          <small>{text.cloudRole}</small>
          <span>{text.desired}: <code>{text.config(lane.cloud)}</code></span>
          {name === "with" && <span>{text.reportedLabel}: <code>{lane.reported === null ? text.none : `v${lane.reported}`}</code></span>}
        </div>
        <Hop tone={hopTone(last, name)} down={!lane.link} step={step} />
        <div className={`ewc-node ewc-edge ewc-${name}`}>
          <strong>{text.edge}</strong>
          <small>{text.edgeRole}</small>
          <span>{text.linkLabel}: <b className={lane.link ? "good" : "bad"}>{lane.link ? text.linkUp : text.linkDown}</b></span>
          <span>{text.workload}: <b className={lane.running ? "good" : "bad"}>{status}</b></span>
          <span>{text.inUse}: <code>{lane.applied === null ? text.none : text.config(lane.applied)}</code></span>
          {staleConfig && <small className="wait">{text.stale}</small>}
          {name === "with" && <span>{text.localCopy}: <b>{lane.localCopy ? text.localCopyYes : text.localCopyNo}</b></span>}
        </div>
      </div>
      <p className="ewc-caption">{last ? caption(text, last, name, lane) : text.ready}</p>
      <dl className="metrics">
        <div><dt>{text.metrics.done}</dt><dd>{lane.done}</dd></div>
        <div><dt>{text.metrics.missed}</dt><dd>{lane.missed}</dd></div>
        <div><dt>{text.metrics.restarts}</dt><dd>{lane.restarts}</dd></div>
      </dl>
      {step > 0 && <ol className="ewc-log" aria-label={text.stepLog}>
        {states.slice(1, step + 1).flatMap((entry, index) => entry.last
          ? [<li key={index}>{caption(text, entry.last, name, entry[name])}</li>] : [])}
      </ol>}
    </Card>
  );
}

export function EdgeConfigDemo({ language }: { language: Language; reducedMotion: boolean }) {
  const text = copy[language];
  const { config, current, configure, controls } = useSimulation(edgeModel, defaultSettings, 1600);
  const states = useMemo(() => replay(config, current.step), [config, current.step]);
  const done = edgeModel.isComplete?.(current) ?? false;
  const summary = current.last ? caption(text, current.last, "with", current.with) : text.ready;
  return (
    <div className="demo ewc-demo">
      <Card className="panel settings">
        <p>{text.intro}</p>
        <div className="field-grid">
          <div className="field">
            <Label htmlFor="ewc-scenario">{text.scenarioLabel}</Label>
            <NativeSelect id="ewc-scenario" value={config.scenario}
              onChange={event => configure({ ...config, scenario: scenarios.find(value => value === event.currentTarget.value) ?? config.scenario })}>
              {scenarios.map(scenario => <NativeSelectOption key={scenario} value={scenario}>{text.scenarios[scenario][0]}</NativeSelectOption>)}
            </NativeSelect>
          </div>
          <div className="field">
            <Label htmlFor="ewc-outage">{text.outageLabel}</Label>
            <NativeSelect id="ewc-outage" value={config.outage}
              onChange={event => configure({ ...config, outage: Number(event.currentTarget.value) })}>
              {outages.map(count => <NativeSelectOption key={count} value={count}>{text.cycles(count)}</NativeSelectOption>)}
            </NativeSelect>
          </div>
        </div>
        <p className="muted">{text.scenarios[config.scenario][1]}</p>
      </Card>
      <PlaybackControls {...controls} language={language} summary={summary} />
      <div className="comparison">
        <LaneCard name="without" title={text.without} hint={text.withoutHint} states={states} step={current.step} text={text} />
        <LaneCard name="with" title={text.withPattern} hint={text.withHint} states={states} step={current.step} text={text} />
      </div>
      <Card as="section" className="panel observation">
        <h3>{text.observationTitle}</h3>
        <p>{current.step === 0 ? text.observationReady : done ? text.observation(config.scenario, current.without.missed, current.with.missed) : text.keyPoint}</p>
      </Card>
    </div>
  );
}
