import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useMemo } from "react";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { useSimulation } from "../../simulation/useSimulation";
import { caption, copy, type ValetCopy } from "./copy";
import { defaultSettings, replay, scenarios, sizes, valetModel } from "./model";
import type { Lane, ValetEvent, ValetState } from "./model";
import "./demo.css";

type Tone = "good" | "wait";
type LaneName = "without" | "with";

function Hop({ tone, idle, step }: { tone?: Tone; idle?: boolean; step: number }) {
  return (
    <span className={`vk-hop${idle ? " idle" : ""}${tone ? ` active ${tone}` : ""}`} aria-hidden="true">
      {tone && <i key={step} className={`vk-chip ${tone}`} />}
    </span>
  );
}

/** Without the pattern the data hops go through the app; with it, only key requests do. */
function hopTones(event: ValetEvent | null, name: LaneName): [Tone | undefined, Tone | undefined] {
  switch (event) {
    case "ask": case "grant": return ["good", undefined];
    case "send": return name === "without" ? ["good", "good"] : [undefined, undefined];
    case "retry": return name === "with" ? ["good", undefined] : [undefined, undefined];
    case "other": case "read": return name === "without" ? ["wait", undefined] : [undefined, undefined];
    default: return [undefined, undefined];
  }
}

const directEvents: readonly ValetEvent[] = ["send", "retry", "other", "read"];

function LaneCard({ name, title, hint, states, step, size, text }: {
  name: LaneName; title: string; hint: string; states: readonly ValetState[]; step: number; size: number; text: ValetCopy;
}) {
  const { last, ...lanes } = states[step];
  const lane: Lane = lanes[name];
  const [first, second] = hopTones(last, name);
  const relay = name === "without";
  const directTone: Tone | undefined = last && directEvents.includes(last) && lane.outcome
    ? lane.outcome === "ok" ? "good" : lane.outcome === "denied" ? "wait" : undefined
    : undefined;
  const directText = directTone === "good" ? text.directOk : directTone === "wait" ? text.directDenied : text.directIdle;
  return (
    <Card as="section" className="panel lane vk-lane" aria-label={title}>
      <h3>{title}</h3>
      <p>{hint}</p>
      <div className="vk-flow" data-request-flow={relay ? "baseline" : "primary"}>
        <div className="vk-node">
          <strong>{text.client}</strong>
          <small>{text.clientRole}</small>
          {!relay && <span>{text.keyLabel}: <b className={lane.key === "valid" ? "good" : lane.key === "expired" ? "bad" : undefined}>{text.keys[lane.key]}</b></span>}
        </div>
        <Hop tone={first} step={step} />
        <div className={`vk-node vk-app vk-${name}`}>
          <strong>{text.app}</strong>
          <small>{text.appRole[name]}</small>
        </div>
        <Hop tone={second} idle={!relay} step={step} />
        <div className="vk-node">
          <strong>{text.storage}</strong>
          <small>{text.storageRole[name]}</small>
        </div>
      </div>
      {!relay && (
        <p className={`vk-direct${directTone ? ` ${directTone}` : ""}`}>
          {text.directPath}: <b className={directTone}>{directText}</b>
        </p>
      )}
      <p className="vk-caption">{last ? caption(text, last, name, lane, size) : text.ready}</p>
      <dl className="metrics">
        <div><dt>{text.metrics.appData}</dt><dd>{text.size(lane.appData)}</dd></div>
        <div><dt>{text.metrics.uploaded}</dt><dd>{lane.uploaded}</dd></div>
        <div><dt>{text.metrics.denied}</dt><dd>{lane.denied}</dd></div>
      </dl>
      {step > 0 && <ol className="vk-log" aria-label={text.stepLog}>
        {states.slice(1, step + 1).flatMap((entry, index) => entry.last
          ? [<li key={index}>{caption(text, entry.last, name, entry[name], size)}</li>] : [])}
      </ol>}
    </Card>
  );
}

export function ValetKeyDemo({ language }: { language: Language; reducedMotion: boolean }) {
  const text = copy[language];
  const { config, current, configure, controls } = useSimulation(valetModel, defaultSettings, 1600);
  const states = useMemo(() => replay(config, current.step), [config, current.step]);
  const done = valetModel.isComplete?.(current) ?? false;
  const summary = current.last ? caption(text, current.last, "with", current.with, config.size) : text.ready;
  return (
    <div className="demo vk-demo">
      <Card className="panel settings">
        <p>{text.intro}</p>
        <div className="field-grid">
          <div className="field">
            <Label htmlFor="vk-scenario">{text.scenarioLabel}</Label>
            <NativeSelect id="vk-scenario" value={config.scenario}
              onChange={event => configure({ ...config, scenario: scenarios.find(value => value === event.currentTarget.value) ?? config.scenario })}>
              {scenarios.map(scenario => <NativeSelectOption key={scenario} value={scenario}>{text.scenarios[scenario][0]}</NativeSelectOption>)}
            </NativeSelect>
          </div>
          <div className="field">
            <Label htmlFor="vk-size">{text.sizeLabel}</Label>
            <NativeSelect id="vk-size" value={config.size}
              onChange={event => configure({ ...config, size: Number(event.currentTarget.value) })}>
              {sizes.map(size => <NativeSelectOption key={size} value={size}>{text.size(size)}</NativeSelectOption>)}
            </NativeSelect>
          </div>
        </div>
        <p className="muted">{text.scenarios[config.scenario][1]}</p>
      </Card>
      <PlaybackControls {...controls} language={language} summary={summary} />
      <div className="comparison">
        <LaneCard name="without" title={text.without} hint={text.withoutHint} states={states} step={current.step} size={config.size} text={text} />
        <LaneCard name="with" title={text.withPattern} hint={text.withHint} states={states} step={current.step} size={config.size} text={text} />
      </div>
      <Card as="section" className="panel observation">
        <h3>{text.observationTitle}</h3>
        <p>{current.step === 0 ? text.observationReady : done ? text.observation(config.scenario, config.size, current.without.appData, current.with.appData, current.with.denied) : text.keyPoint}</p>
      </Card>
    </div>
  );
}
