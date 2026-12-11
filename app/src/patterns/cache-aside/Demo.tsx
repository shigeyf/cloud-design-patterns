import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { RequestBatch } from "../../simulation/RequestBatch";
import { SettingsForm } from "../../simulation/SettingsForm";
import { useSimulation } from "../../simulation/useSimulation";
import { cacheAsideCopy, type CacheAsideText } from "./copy";
import { cacheAsideModel, defaultCacheAsideConfig, isFresh, scripts } from "./model";
import type { CacheAsideState, Key, Outcome, Scenario } from "./model";
import "./demo.css";

const scenarios = Object.keys(scripts) as Scenario[];
const keys: readonly Key[] = ["A", "B"];
const ttlField = { key: "ttl", min: 1, max: 8 } as const;

type Dots = { count: number; tone: "neutral" | "good" | "bad" | "wait"; stage: 0 | 1 };
const none: Dots = { count: 0, tone: "neutral", stage: 0 };

function cacheDots({ last }: CacheAsideState): Dots {
  if (!last || last.operation.kind === "restart") return none;
  const { guarded, operation } = last;
  if (operation.kind === "update") return { count: Number(guarded.kind === "update" && guarded.invalidated), tone: "wait", stage: 1 };
  if (guarded.kind !== "read") return none;
  return { count: 1, tone: guarded.stale ? "bad" : guarded.source === "cache" ? "good" : "wait", stage: 0 };
}

function databaseDots({ last }: CacheAsideState, lane: "direct" | "guarded"): Dots {
  if (!last || last.operation.kind === "restart") return none;
  if (last.operation.kind === "update") return { count: 1, tone: "good", stage: 0 };
  const outcome = last[lane];
  return { count: Number(outcome.kind === "read" && outcome.source === "db"), tone: "wait", stage: lane === "guarded" ? 1 : 0 };
}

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
  const toCache = cacheDots(state);
  const toDatabase = databaseDots(state, lane);
  return (
    <Card as="section" className="panel lane ca-lane" aria-label={title}>
      <h3>{title}</h3>
      <p className="muted">{hint}</p>
      <div className="ca-flow" data-request-flow={guarded ? "primary" : "baseline"}>
        <div className="ca-node"><strong>{text.app}</strong><span>{text.appRole}</span></div>
        <div className="ca-branches">
          <div className="ca-branch">
            {guarded
              ? <RequestBatch key={`cache-${step}`} stage={toCache.stage} batches={[{ count: toCache.count, tone: toCache.tone }]} />
              : <div className="ca-gap" />}
            <small className="ca-call">{guarded ? text.cacheCall(state) : ""}</small>
            <div className={`ca-node ca-cache${guarded ? "" : " ca-absent"}${guarded && toCache.count > 0 ? " ca-touched" : ""}`}>
              <strong>{guarded ? text.cache : text.noCache}</strong>
              {guarded && <>
                <span>{text.cacheRole}</span>
                <ul>
                  {keys.map(key => {
                    const entry = cache[key];
                    const fresh = entry !== undefined && isFresh(entry, step, ttl);
                    const stale = fresh && entry.version !== db[key];
                    return (
                      <li key={key} className={stale ? "bad" : fresh ? "good" : "muted"}>
                        {fresh ? text.entry(key, entry.version, step - entry.storedAt, ttl) : `product:${key}: ${entry ? text.expired : text.empty}`}
                        {stale && <b> · {text.staleBadge}</b>}
                      </li>
                    );
                  })}
                </ul>
              </>}
            </div>
          </div>
          <div className="ca-branch">
            <RequestBatch key={`db-${step}`} stage={toDatabase.stage} batches={[{ count: toDatabase.count, tone: toDatabase.tone }]} />
            <small className="ca-call">{text.dbCall(state, lane)}</small>
            <div className={`ca-node ca-database${toDatabase.count > 0 ? " ca-touched" : ""}`}>
              <strong>{text.database}</strong>
              <span>{text.databaseRole}</span>
              <ul>{keys.map(key => <li key={key}>{text.version(key, db[key])}</li>)}</ul>
            </div>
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

export function CacheAsideDemo({ language }: { language: Language; reducedMotion: boolean }) {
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
