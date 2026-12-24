import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { SettingsForm } from "../../simulation/SettingsForm";
import { useSimulation } from "../../simulation/useSimulation";
import { CacheScene } from "./CacheScene";
import { cacheAsideCopy, type CacheAsideText } from "./copy";
import { cacheAsideModel, defaultCacheAsideConfig, isFresh, scripts } from "./model";
import type { CacheAsideState, Key, Outcome, Scenario } from "./model";
import "./demo.css";

const scenarios = Object.keys(scripts) as Scenario[];
const keys: readonly Key[] = ["A", "B"];
const ttlField = { key: "ttl", min: 1, max: 8 } as const;

function outcomeTone(outcome: Outcome) {
  if (outcome.kind !== "read") return "muted";
  return outcome.stale ? "bad" : outcome.source === "cache" ? "good" : "wait";
}

function Lane({ title, hint, state, lane, ttl, text }: {
  title: string; hint: string; state: CacheAsideState; lane: "direct" | "guarded"; ttl: number; text: CacheAsideText;
}) {
  const guarded = lane === "guarded";
  const { step, last, db, cache } = state;
  const outcome = last?.[lane];
  return (
    <Card as="section" className="panel lane ca-lane" aria-label={title}>
      <h3>{title}</h3>
      <p className="muted">{hint}</p>
      <div className="ca-flow" data-request-flow={guarded ? "primary" : "baseline"}>
        <CacheScene key={step} state={state} lane={lane} labels={text} />
        <div className="ca-details">
          <div><strong>{text.app}</strong><span>{text.appRole}</span></div>
          {guarded && <div>
            <strong>{text.cache}</strong><span>{text.cacheRole}</span>
            <small>{text.cacheCall(state)}</small>
            <ul>{keys.map(key => {
              const entry = cache[key];
              const fresh = entry !== undefined && isFresh(entry, step, ttl);
              const stale = fresh && entry.version !== db[key];
              return <li key={key} className={stale ? "bad" : fresh ? "good" : "muted"}>
                {fresh ? text.entry(key, entry.version, step - entry.storedAt, ttl) : `product:${key}: ${entry ? text.expired : text.empty}`}
                {stale && <b> · {text.staleBadge}</b>}
              </li>;
            })}</ul>
          </div>}
          <div>
            <strong>{text.database}</strong><span>{text.databaseRole}</span>
            <small>{text.dbCall(state, lane)}</small>
            <ul>{keys.map(key => <li key={key}>{text.version(key, db[key])}</li>)}</ul>
          </div>
        </div>
      </div>
      <p className={outcome ? outcomeTone(outcome) : "muted"}>
        {last && outcome ? <><strong>{text.operation(last.operation)}</strong>: {text.result(outcome)}</> : text.idle}
      </p>
      <dl className="metrics">
        <div><dt>{text.dbReads}</dt><dd>{state[lane].dbReads}</dd></div>
        <div><dt>{text.hits}</dt><dd className="good">{state[lane].hits}</dd></div>
        <div><dt>{text.staleReads}</dt><dd className="bad">{state[lane].stale}</dd></div>
      </dl>
    </Card>
  );
}

export function CacheAsideDemo({ language, reducedMotion }: { language: Language; reducedMotion: boolean }) {
  const text = cacheAsideCopy[language];
  const { config, current, configure, controls } = useSimulation(cacheAsideModel, defaultCacheAsideConfig, 2200);

  return (
    <div className="demo ca-demo">
      <Card className="panel ca-intro">
        <p className="ca-key-point">{text.keyPoint}</p>
        <div className="ca-select">
          <Label htmlFor="ca-scenario">{text.scenario}</Label>
          <NativeSelect id="ca-scenario" value={config.scenario} onChange={event => {
            const scenario = scenarios.find(value => value === event.currentTarget.value);
            if (scenario) configure({ ...config, scenario });
          }}>
            {scenarios.map(scenario => <NativeSelectOption key={scenario} value={scenario}>{text.scenarios[scenario][0]}</NativeSelectOption>)}
          </NativeSelect>
        </div>
        <p className="muted">{text.scenarios[config.scenario][1]}</p>
      </Card>
      <SettingsForm fields={[{ ...ttlField, label: text.ttl }]} applied={config} defaults={defaultCacheAsideConfig} language={language}
        onApply={({ ttl }) => configure({ ...config, ttl })} />
      <PlaybackControls {...controls} language={language} summary={text.summary(current)} />
      <Card className="panel">
        <h3>{text.scriptTitle}</h3>
        <p className="muted">{text.scriptHelp(config.ttl)}</p>
        <ol className="ca-script">
          {scripts[config.scenario].map((operation, index) => (
            <li key={index} aria-current={index + 1 === current.step ? "step" : undefined}
              className={index < current.step ? "ca-done" : undefined}>
              <span>{index + 1}</span> {text.operation(operation)}
            </li>
          ))}
        </ol>
      </Card>
      <p className="ca-legend muted">{text.trafficLegend} {reducedMotion && text.motionOff}</p>
      <div className="comparison">
        <Lane title={text.direct} hint={text.directHint} state={current} lane="direct" ttl={config.ttl} text={text} />
        <Lane title={text.guarded} hint={text.guardedHint} state={current} lane="guarded" ttl={config.ttl} text={text} />
      </div>
      <Card className="panel observation">
        <h3>{text.observationTitle}</h3>
        <p>{text.observation(current, config.scenario)}</p>
      </Card>
    </div>
  );
}
