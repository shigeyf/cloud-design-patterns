import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useMemo } from "react";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { useSimulation } from "../../simulation/useSimulation";
import { caption, copy, eventName, type FederatedCopy } from "./copy";
import { appCounts, defaultSettings, federatedModel, replay, scenarios } from "./model";
import type { FederatedEvent, FederatedState, Lane, Outcome } from "./model";
import "./demo.css";

type Tone = "good" | "bad" | "wait";
type LaneName = "without" | "with";

const outcomeTone: Record<Outcome, Tone | undefined> = { prompt: "good", silent: "good", allowed: "bad", denied: "wait", disabled: "wait", idle: undefined };

function Hop({ tone, step }: { tone?: Tone; step: number }) {
  return (
    <span className={`fi-hop${tone ? ` active ${tone}` : ""}`} aria-hidden="true">
      {tone && <i key={step} className={`fi-chip ${tone}`} />}
    </span>
  );
}

const targetApp = (event: FederatedEvent | null) => event && (event.kind === "open" || event.kind === "return") ? event.app : null;

/** Without an identity provider the user talks to each app. With one, only a still-valid token (or a fresh sign-in) reaches the apps. */
function hopTones(event: FederatedEvent | null, outcome: Outcome | null): [Tone | undefined, Tone | undefined] {
  if (!event || !outcome || !outcomeTone[outcome] || targetApp(event) === null) return [undefined, undefined];
  return [outcomeTone[outcome], outcome === "denied" ? undefined : outcomeTone[outcome]];
}

function LaneCard({ name, title, hint, states, step, text }: {
  name: LaneName; title: string; hint: string; states: readonly FederatedState[]; step: number; text: FederatedCopy;
}) {
  const { last, ...lanes } = states[step];
  const lane: Lane = lanes[name];
  const federated = name === "with";
  const [front, inner] = hopTones(last, lane.outcome);
  const target = targetApp(last);
  const sessionText = text.sessions[name];
  return (
    <Card as="section" className="panel lane fi-lane" aria-label={title}>
      <h3>{title}</h3>
      <p>{hint}</p>
      <div className="fi-flow" data-request-flow={federated ? "primary" : "baseline"}>
        <div className="fi-node">
          <strong>{text.user}</strong>
          <small>{text.userRole}</small>
        </div>
        <Hop tone={front} step={step} />
        {federated && <>
          <div className="fi-node fi-idp">
            <strong>{text.idp}</strong>
            <small>{text.idpRole}</small>
            <span>{text.userState}: <b className={lane.userEnabled ? "good" : "bad"}>{lane.userEnabled ? text.userEnabled : text.userDisabled}</b></span>
            <span>{text.ssoState}: <b>{lane.sso ? text.yes : text.no}</b></span>
          </div>
          <Hop tone={inner} step={step} />
        </>}
        <ul className="fi-apps" aria-label={title}>
          {lane.sessions.map((session, app) => (
            <li key={app} className={`fi-node fi-app${target === app ? " target" : ""}`}>
              <strong>{text.appName(app)}</strong>
              <span>{text.passwordStore}: <b>{federated ? text.storeNone : text.storeHere}</b></span>
              {!federated && <span>{text.accountLabel}: <b className={lane.accounts[app] ? undefined : "good"}>{lane.accounts[app] ? text.accountOn : text.accountOff}</b></span>}
              <span>{text.sessionLabel[name]}: <b>{sessionText[session]}</b></span>
            </li>
          ))}
        </ul>
      </div>
      <p className="fi-caption">
        {last && lane.outcome ? <>
          <span className="fi-request">{text.lastEvent}: {eventName(text, last)}</span>
          <b className={outcomeTone[lane.outcome]}>{text.outcomes[lane.outcome]}</b>
          {" "}{caption(text, last, name, lane)}
        </> : text.ready}
      </p>
      <dl className="metrics">
        <div><dt>{text.metrics.signIns}</dt><dd>{lane.signIns}</dd></div>
        <div><dt>{text.metrics.disabled}</dt><dd>{lane.disabled === null ? text.none : `${lane.disabled} / ${lane.needed}`}</dd></div>
        <div><dt>{text.metrics.reach}</dt><dd>{lane.reach === null ? text.none : lane.reach}</dd></div>
      </dl>
      {step > 0 && <ol className="fi-log" aria-label={text.stepLog}>
        {states.slice(1, step + 1).flatMap((entry, index) => entry.last
          ? [<li key={index}>{eventName(text, entry.last)}: {caption(text, entry.last, name, entry[name])}</li>]
          : [])}
      </ol>}
    </Card>
  );
}

export function FederatedIdentityDemo({ language }: { language: Language; reducedMotion: boolean }) {
  const text = copy[language];
  const { config, current, configure, controls } = useSimulation(federatedModel, defaultSettings, 1600);
  const states = useMemo(() => replay(config, current.step), [config, current.step]);
  const done = federatedModel.isComplete?.(current) ?? false;
  const summary = current.last && current.with.outcome ? caption(text, current.last, "with", current.with) : text.ready;
  return (
    <div className="demo fi-demo">
      <Card className="panel settings">
        <p>{text.intro}</p>
        <div className="field-grid">
          <div className="field">
            <Label htmlFor="fi-scenario">{text.scenarioLabel}</Label>
            <NativeSelect id="fi-scenario" value={config.scenario}
              onChange={event => configure({ ...config, scenario: scenarios.find(value => value === event.currentTarget.value) ?? config.scenario })}>
              {scenarios.map(scenario => <NativeSelectOption key={scenario} value={scenario}>{text.scenarios[scenario][0]}</NativeSelectOption>)}
            </NativeSelect>
          </div>
          <div className="field">
            <Label htmlFor="fi-apps">{text.appsLabel}</Label>
            <NativeSelect id="fi-apps" value={String(config.apps)}
              onChange={event => configure({ ...config, apps: appCounts.find(value => String(value) === event.currentTarget.value) ?? config.apps })}>
              {appCounts.map(count => <NativeSelectOption key={count} value={String(count)}>{text.appCount(count)}</NativeSelectOption>)}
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
        <p>{current.step === 0 ? text.observationReady : done ? text.observation(config.scenario, config.apps, current.without.signIns, current.with.signIns) : text.keyPoint}</p>
      </Card>
    </div>
  );
}
