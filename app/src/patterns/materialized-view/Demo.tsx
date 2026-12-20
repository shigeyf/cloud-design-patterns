import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { RequestBatch } from "../../simulation/RequestBatch";
import { SettingsForm } from "../../simulation/SettingsForm";
import { useSimulation } from "../../simulation/useSimulation";
import { materializedViewCopy, type MaterializedViewText } from "./copy";
import { defaultMaterializedViewConfig, materializedViewModel, scripts, totalWork } from "./model";
import type { MaterializedViewState, Scenario } from "./model";
import "./demo.css";

const scenarios = Object.keys(scripts) as Scenario[];
const fields = [
  { key: "sourceRows", min: 1, max: 100 },
  { key: "refreshEvery", min: 1, max: 6 },
] as const;

type Lane = "direct" | "guarded";
type Tone = "neutral" | "good" | "bad" | "wait";

const queryOutcome = (state: MaterializedViewState, lane: Lane) => {
  const outcome = state.last?.[lane];
  return outcome?.kind === "query" ? outcome : null;
};

function WorkRow({ label, work, rows, kind, text }: {
  label: string; work: number; rows: number; kind: "query" | "refresh"; text: MaterializedViewText;
}) {
  const width = work > 0 ? Math.max((work / rows) * 100, 2) : 0;
  return (
    <div className="mv-work">
      <span>{label}</span>
      <span className="mv-bar" aria-hidden="true"><i className={`mv-fill-${kind}`} style={{ width: `${width}%` }} /></span>
      <b>{work > 0 ? text.rows(work) : "—"}</b>
    </div>
  );
}

function Flow({ state, lane, refreshEvery, text }: {
  state: MaterializedViewState; lane: Lane; refreshEvery: number; text: MaterializedViewText;
}) {
  const guarded = lane === "guarded";
  const { step, last, version, viewVersion } = state;
  const query = queryOutcome(state, lane);
  const toView: { count: number; tone: Tone } = { count: guarded && query ? 1 : 0, tone: query?.stale ? "bad" : "good" };
  const toSource = {
    count: last && (last.operation !== "query" || !guarded) ? 1 : 0,
    tone: (last?.operation === "query" ? "wait" : "good") as Tone,
  };
  const behind = version - viewVersion;
  return (
    <div className="mv-flow" data-request-flow={guarded ? "primary" : "baseline"}>
      <div className="mv-node mv-app"><strong>{text.app}</strong><span>{text.appRole}</span></div>
      <div className="mv-branches">
        <div className="mv-branch">
          {guarded
            ? <RequestBatch key={`view-${step}`} batches={[toView]} />
            : <div className="mv-gap" />}
          <small className="mv-call">{guarded ? text.viewCall(state) : ""}</small>
          <div className={`mv-node${guarded ? "" : " mv-absent"}${toView.count > 0 ? " mv-touched" : ""}`}>
            <strong>{guarded ? text.view : text.noView}</strong>
            {guarded && <>
              <span>{text.viewRole}</span>
              <ul>
                <li>{text.viewMeta(state)}</li>
                {behind > 0 && <li className="bad"><b>{text.staleBadge(behind)}</b></li>}
              </ul>
            </>}
          </div>
        </div>
        <div className="mv-branch">
          <RequestBatch key={`source-${step}`} batches={[toSource]} />
          <small className="mv-call">{text.sourceCall(state, lane)}</small>
          <div className={`mv-node${toSource.count > 0 ? " mv-touched" : ""}`}>
            <strong>{text.source}</strong>
            <span>{text.sourceRole}</span>
            <ul><li>{text.sourceMeta(state)}</li></ul>
          </div>
        </div>
      </div>
      <p className={`mv-refresh${guarded ? "" : " mv-absent"}${guarded && last?.refreshedRows != null ? " mv-touched" : ""}`}>
        <strong>{text.refreshJob}</strong> {text.refreshStatus(state, lane, refreshEvery)}
      </p>
    </div>
  );
}

function LanePanel({ title, hint, state, lane, refreshEvery, text }: {
  title: string; hint: string; state: MaterializedViewState; lane: Lane; refreshEvery: number; text: MaterializedViewText;
}) {
  const { last, rows } = state;
  const outcome = last?.[lane];
  const query = queryOutcome(state, lane);
  const totals = state[lane];
  return (
    <Card as="section" className="panel lane mv-lane" aria-label={title}>
      <h3>{title}</h3>
      <p className="muted">{hint}</p>
      <Flow state={state} lane={lane} refreshEvery={refreshEvery} text={text} />
      <p className={query ? (query.stale ? "bad" : "good") : "muted"}>
        {last && outcome ? <><strong>{text.operation(last.operation)}</strong>: {text.result(outcome, lane)}</> : text.idle}
      </p>
      <div className="mv-works">
        <h4>{text.workTitle}</h4>
        <WorkRow label={text.queryWork} work={query?.work ?? 0} rows={rows} kind="query" text={text} />
        <WorkRow label={text.refreshWork} work={lane === "guarded" ? last?.refreshedRows ?? 0 : 0} rows={rows} kind="refresh" text={text} />
      </div>
      <dl className="metrics">
        <div><dt>{text.queryWork}</dt><dd>{text.count(totals.queryWork)}</dd></div>
        <div><dt>{text.refreshWork}</dt><dd>{text.count(totals.refreshWork)}</dd></div>
        <div><dt>{text.totalWork}</dt><dd>{text.count(totalWork(totals))}</dd></div>
        <div><dt>{text.staleReads}</dt><dd className="bad">{totals.stale}</dd></div>
      </dl>
    </Card>
  );
}

export function MaterializedViewDemo({ language }: { language: Language; reducedMotion: boolean }) {
  const text = materializedViewCopy[language];
  const { config, current, configure, controls } = useSimulation(materializedViewModel, defaultMaterializedViewConfig, 2200);
  const labels = { sourceRows: text.sourceRows, refreshEvery: text.refreshEvery };

  return (
    <div className="demo mv-demo">
      <Card className="panel mv-intro">
        <p className="mv-key-point">{text.keyPoint}</p>
        <div className="mv-select">
          <Label htmlFor="mv-scenario">{text.scenario}</Label>
          <NativeSelect id="mv-scenario" value={config.scenario} onChange={event => {
            const scenario = scenarios.find(value => value === event.currentTarget.value);
            if (scenario) configure({ ...config, scenario });
          }}>
            {scenarios.map(scenario => <NativeSelectOption key={scenario} value={scenario}>{text.scenarios[scenario][0]}</NativeSelectOption>)}
          </NativeSelect>
        </div>
        <p className="muted">{text.scenarios[config.scenario][1]}</p>
      </Card>
      <SettingsForm fields={fields.map(field => ({ ...field, label: labels[field.key] }))} applied={config} defaults={defaultMaterializedViewConfig}
        language={language} onApply={({ sourceRows, refreshEvery }) => configure({ ...config, sourceRows, refreshEvery })} />
      <PlaybackControls {...controls} language={language} summary={text.summary(current)} />
      <Card className="panel">
        <h3>{text.scriptTitle}</h3>
        <p className="muted">{text.scriptHelp(config.refreshEvery)}</p>
        <ol className="mv-script">
          {scripts[config.scenario].map((operation, index) => (
            <li key={index} aria-current={index + 1 === current.step ? "step" : undefined}
              className={index < current.step ? "mv-done" : undefined}>
              <span>{index + 1}</span> {text.operation(operation)}
            </li>
          ))}
        </ol>
      </Card>
      <div className="comparison">
        <LanePanel title={text.direct} hint={text.directHint} state={current} lane="direct" refreshEvery={config.refreshEvery} text={text} />
        <LanePanel title={text.guarded} hint={text.guardedHint} state={current} lane="guarded" refreshEvery={config.refreshEvery} text={text} />
      </div>
      <Card className="panel observation">
        <h3>{text.observationTitle}</h3>
        <p>{text.observation(current, config.scenario)}</p>
      </Card>
    </div>
  );
}
