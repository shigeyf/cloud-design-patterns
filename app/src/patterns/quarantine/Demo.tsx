import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useMemo } from "react";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { useSimulation } from "../../simulation/useSimulation";
import { caption, copy, eventName, type QuarantineCopy } from "./copy";
import { artifacts, defaultSettings, quarantineModel, replay, scenarios } from "./model";
import type { Lane, Outcome, Place, QuarantineEvent, QuarantineState } from "./model";
import "./demo.css";

type Tone = "good" | "bad" | "wait";
type LaneName = "without" | "with";

const outcomeTone: Record<Outcome, Tone | undefined> = { consumed: "good", promoted: "good", harmed: "bad", held: "wait", isolated: "good", pulled: "wait", idle: undefined };

function Hop({ tone, step }: { tone?: Tone; step: number }) {
  return (
    <span className={`qr-hop${tone ? ` active ${tone}` : ""}`} aria-hidden="true">
      {tone && <i key={step} className={`qr-chip ${tone}`} />}
    </span>
  );
}

/** Arrivals use the first hop, and scan results use the hop out of quarantine. */
function hopTones(event: QuarantineEvent | null, outcome: Outcome | null): [Tone | undefined, Tone | undefined] {
  const tone = outcome ? outcomeTone[outcome] : undefined;
  if (!event || !tone) return [undefined, undefined];
  return event.kind === "arrive" ? [tone, undefined] : event.kind === "scan" ? [undefined, tone] : [undefined, undefined];
}

function Contents({ places, place, text, infected }: { places: readonly Place[]; place: Place; text: QuarantineCopy; infected: readonly boolean[] }) {
  const items = places.flatMap((current, item) => current === place ? [item] : []);
  return (
    <ul className="qr-contents">
      {items.length === 0
        ? <li className="muted">{text.empty}</li>
        : items.map(item => <li key={item}>{text.itemName(item)}{infected[item] && <b className="bad"> ({text.infected})</b>}</li>)}
    </ul>
  );
}

function LaneCard({ name, title, hint, states, step, infected, text }: {
  name: LaneName; title: string; hint: string; states: readonly QuarantineState[]; step: number; infected: readonly boolean[]; text: QuarantineCopy;
}) {
  const { last, ...lanes } = states[step];
  const lane: Lane = lanes[name];
  const quarantined = name === "with";
  const [front, inner] = hopTones(last, lane.outcome);
  return (
    <Card as="section" className="panel lane qr-lane" aria-label={title}>
      <h3>{title}</h3>
      <p>{hint}</p>
      <div className="qr-flow" data-request-flow={quarantined ? "primary" : "baseline"}>
        <div className="qr-node">
          <strong>{text.source}</strong>
          <small>{text.sourceRole}</small>
        </div>
        <Hop tone={front} step={step} />
        {quarantined && <>
          <div className="qr-node qr-quarantine">
            <strong>{text.quarantine}</strong>
            <small>{text.quarantineRole}</small>
            <Contents places={lane.places} place="quarantine" text={text} infected={infected} />
          </div>
          <Hop tone={inner} step={step} />
        </>}
        <div className="qr-stores">
          <div className="qr-node qr-trusted">
            <strong>{text.trusted}</strong>
            <small>{quarantined ? text.trustedRole : text.trustedWithoutRole}</small>
            <Contents places={lane.places} place="trusted" text={text} infected={infected} />
          </div>
          {quarantined && (
            <div className="qr-node qr-isolated">
              <strong>{text.isolated}</strong>
              <small>{text.isolatedRole}</small>
              <Contents places={lane.places} place="isolated" text={text} infected={infected} />
            </div>
          )}
        </div>
      </div>
      <p className="qr-caption">
        {last && lane.outcome ? <>
          <span className="qr-request">{text.lastEvent}: {eventName(text, last)}</span>
          <b className={outcomeTone[lane.outcome]}>{text.outcomes[lane.outcome]}</b>
          {" "}{caption(text, last, lane)}
        </> : text.ready}
      </p>
      <dl className="metrics">
        <div><dt>{text.metrics.clean}</dt><dd>{lane.consumedClean}</dd></div>
        <div><dt>{text.metrics.infected}</dt><dd>{lane.consumedInfected}</dd></div>
        <div><dt>{text.metrics.isolated}</dt><dd>{lane.isolated}</dd></div>
      </dl>
      {step > 0 && <ol className="qr-log" aria-label={text.stepLog}>
        {states.slice(1, step + 1).flatMap((entry, index) => entry.last
          ? [<li key={index}>{eventName(text, entry.last)}: {caption(text, entry.last, entry[name])}</li>]
          : [])}
      </ol>}
    </Card>
  );
}

export function QuarantineDemo({ language }: { language: Language; reducedMotion: boolean }) {
  const text = copy[language];
  const { config, current, configure, controls } = useSimulation(quarantineModel, defaultSettings, 1600);
  const states = useMemo(() => replay(config, current.step), [config, current.step]);
  const infected = useMemo(() => artifacts(config).map(artifact => artifact.infected), [config]);
  const done = quarantineModel.isComplete?.(current) ?? false;
  const summary = current.last && current.with.outcome ? caption(text, current.last, current.with) : text.ready;
  return (
    <div className="demo qr-demo">
      <Card className="panel settings">
        <p>{text.intro}</p>
        <div className="field-grid">
          <div className="field">
            <Label htmlFor="qr-scenario">{text.scenarioLabel}</Label>
            <NativeSelect id="qr-scenario" value={config.scenario}
              onChange={event => configure({ scenario: scenarios.find(value => value === event.currentTarget.value) ?? config.scenario })}>
              {scenarios.map(scenario => <NativeSelectOption key={scenario} value={scenario}>{text.scenarios[scenario][0]}</NativeSelectOption>)}
            </NativeSelect>
          </div>
        </div>
        <p className="muted">{text.scenarios[config.scenario][1]} {text.legend}</p>
      </Card>
      <PlaybackControls {...controls} language={language} summary={summary} />
      <div className="comparison">
        <LaneCard name="without" title={text.without} hint={text.withoutHint} states={states} step={current.step} infected={infected} text={text} />
        <LaneCard name="with" title={text.withPattern} hint={text.withHint} states={states} step={current.step} infected={infected} text={text} />
      </div>
      <Card as="section" className="panel observation">
        <h3>{text.observationTitle}</h3>
        <p>{current.step === 0 ? text.observationReady : done ? text.observation(config.scenario, current.without, current.with) : text.keyPoint}</p>
      </Card>
    </div>
  );
}
