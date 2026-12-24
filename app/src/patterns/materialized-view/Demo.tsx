import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { CSSProperties } from "react";
import type { Language } from "../../app/language";
import { IsometricNode } from "../../simulation/IsometricNode";
import { PlaybackControls } from "../../simulation/PlaybackControls";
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

const viewRoute = "M109 145 L165 145 L165 75 L216 75";
const viewReturn = "M216 75 L165 75 L165 145 L109 145";
const sourceRoute = "M109 145 L165 145 L165 195 L216 195";
const sourceReturn = "M216 195 L165 195 L165 145 L109 145";
const refreshRoute = "M304 195 L330 195 L330 75 L304 75";

function Packet({ route, kind, delay, stale = false }: {
  route: string; kind: "request" | "response" | "refresh"; delay: number; stale?: boolean;
}) {
  return <circle r="7" className={`mv-packet mv-packet-${kind}${stale ? " mv-packet-stale" : ""}`}
    data-traffic={kind} style={{ offsetPath: `path('${route}')`, animationDelay: `${delay}ms` } as CSSProperties} />;
}

export function MaterializedViewFlow({ state, lane, refreshEvery, text }: {
  state: MaterializedViewState; lane: Lane; refreshEvery: number; text: MaterializedViewText;
}) {
  const guarded = lane === "guarded";
  const { step, last, version, viewVersion } = state;
  const query = queryOutcome(state, lane);
  const toView = guarded && last?.operation === "query";
  const toSource = Boolean(last && !toView);
  const behind = version - viewVersion;
  return (
    <div className="mv-flow" data-request-flow={guarded ? "primary" : "baseline"}>
      <svg className="mv-scene" viewBox="0 0 360 235" aria-hidden="true">
        {guarded && <>
          <path className="mv-rail" data-route="view" d={viewRoute} />
          <path className="mv-rail mv-refresh-rail" data-route="refresh" d={refreshRoute} />
          <path className="mv-arrow mv-refresh-arrow" d="M309 70 L304 75 L309 80" />
        </>}
        <path className="mv-rail" data-route="source" d={sourceRoute} />
        <IsometricNode x={65} y={145} kind="caller" />
        {guarded && <IsometricNode x={260} y={75} kind="server" state={behind > 0 ? "wait" : undefined} />}
        <IsometricNode x={260} y={195} kind="server" />
        <text className="mv-device-id" x="65" y="175">A</text>
        {guarded && <text className="mv-device-id" x="260" y="105">V</text>}
        <text className="mv-device-id" x="260" y="225">S</text>
        <g key={step}>
          {(toView || toSource) && <>
            <Packet route={toView ? viewRoute : sourceRoute} kind="request" delay={0} />
            <Packet route={toView ? viewReturn : sourceReturn} kind="response" delay={550} stale={query?.stale} />
          </>}
          {guarded && last?.refreshedRows != null && <Packet route={refreshRoute} kind="refresh" delay={1100} />}
        </g>
      </svg>
      <div className="mv-details">
        <div><strong>A · {text.app}</strong><span>{text.appRole}</span></div>
        {guarded && <div>
          <strong>V · {text.view}</strong><span>{text.viewRole}</span>
          <span>{text.viewCall(state)} · {text.viewMeta(state)}</span>
          {behind > 0 && <b className="bad">{text.staleBadge(behind)}</b>}
        </div>}
        <div>
          <strong>S · {text.source}</strong><span>{text.sourceRole}</span>
          <span>{text.sourceCall(state, lane)} · {text.sourceMeta(state)}</span>
        </div>
      </div>
      <p className="mv-legend">{text.trafficLegend}</p>
      <p className="mv-refresh">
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
      <MaterializedViewFlow state={state} lane={lane} refreshEvery={refreshEvery} text={text} />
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
