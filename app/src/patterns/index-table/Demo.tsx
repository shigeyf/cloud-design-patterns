import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { RequestBatch } from "../../simulation/RequestBatch";
import { SettingsForm } from "../../simulation/SettingsForm";
import { useSimulation } from "../../simulation/useSimulation";
import { indexTableCopy, type IndexTableText } from "./copy";
import { defaultIndexTableConfig, indexTableModel, scripts } from "./model";
import type { IndexTableState, Scenario } from "./model";
import "./demo.css";

const scenarios = Object.keys(scripts) as Scenario[];
const fields = [
  { key: "items", min: 1, max: 100 },
  { key: "lag", min: 0, max: 4 },
] as const;

type Lane = "direct" | "guarded";
type Tone = "neutral" | "good" | "bad" | "wait";
type Dots = { count: number; tone: Tone };

function WorkRow({ label, work, items, kind, text }: {
  label: string; work: number; items: number; kind: "read" | "write"; text: IndexTableText;
}) {
  const width = work > 0 ? Math.min(Math.max((work / items) * 100, 2), 100) : 0;
  return (
    <div className="ix-work">
      <span>{label}</span>
      <span className="ix-bar" aria-hidden="true"><i className={`ix-fill-${kind}`} style={{ width: `${width}%` }} /></span>
      <b>{work > 0 ? text.rows(work) : "—"}</b>
    </div>
  );
}

function Flow({ state, lane, scenario, text }: { state: IndexTableState; lane: Lane; scenario: Scenario; text: IndexTableText }) {
  const guarded = lane === "guarded";
  const { step, last, matches, indexMatches } = state;
  const outcome = last?.[lane];
  const querying = outcome?.kind === "query";
  const toIndex: Dots = {
    count: guarded && last && (querying || (last.guarded.kind === "write" && last.guarded.indexWrites > 0 && !last.guarded.deferred)) ? 1 : 0,
    tone: querying && outcome.stale ? "bad" : "good",
  };
  const toData: Dots = { count: last ? 1 : 0, tone: querying ? "wait" : "good" };
  const missing = matches - indexMatches;
  return (
    <div className="ix-flow" data-request-flow={guarded ? "primary" : "baseline"}>
      <div className="ix-node ix-app"><strong>{text.app}</strong><span>{text.appRole}</span></div>
      <div className="ix-branches">
        <div className="ix-branch">
          {guarded
            ? <RequestBatch key={`index-${step}`} batches={[toIndex]} />
            : <div className="ix-gap" />}
          <small className="ix-call">{guarded ? text.indexCall(state, scenario) : ""}</small>
          <div className={`ix-node${guarded ? "" : " ix-absent"}${toIndex.count > 0 ? " ix-touched" : ""}`}>
            <strong>{guarded ? text.index : text.noIndex}</strong>
            {guarded && <>
              <span>{text.indexRole}</span>
              <ul>
                <li>{text.indexMeta(state, scenario)}</li>
                {missing > 0 && <li className="bad"><b>{text.staleBadge(missing)}</b></li>}
              </ul>
            </>}
          </div>
        </div>
        <div className="ix-branch">
          <RequestBatch key={`data-${step}`} stage={guarded && querying ? 1 : 0} batches={[toData]} />
          <small className="ix-call">{text.dataCall(state, lane, scenario)}</small>
          <div className={`ix-node${toData.count > 0 ? " ix-touched" : ""}`}>
            <strong>{text.data}</strong>
            <span>{text.dataRole}</span>
            <ul><li>{text.dataMeta(state, scenario)}</li></ul>
          </div>
        </div>
      </div>
      <p className={`ix-sync${guarded ? "" : " ix-absent"}${guarded && last?.applied != null ? " ix-touched" : ""}`}>
        <strong>{text.maintainer}</strong> {text.maintainerStatus(state, lane)}
      </p>
    </div>
  );
}

function LanePanel({ title, hint, state, lane, scenario, text }: {
  title: string; hint: string; state: IndexTableState; lane: Lane; scenario: Scenario; text: IndexTableText;
}) {
  const { last, items } = state;
  const outcome = last?.[lane];
  const totals = state[lane];
  const readWork = outcome?.kind === "query" ? outcome.work : 0;
  const writeWork = outcome?.kind === "write" ? outcome.sourceWrites + outcome.indexWrites : 0;
  return (
    <Card as="section" className="panel lane ix-lane" aria-label={title}>
      <h3>{title}</h3>
      <p className="muted">{hint}</p>
      <Flow state={state} lane={lane} scenario={scenario} text={text} />
      <p className={outcome?.kind === "query" ? (outcome.stale ? "bad" : "good") : "muted"}>
        {last && outcome ? <><strong>{text.operation(last.operation, scenario)}</strong>: {text.result(outcome, lane, scenario)}</> : text.idle}
      </p>
      <div className="ix-works">
        <h4>{text.workTitle}</h4>
        <WorkRow label={text.readWork} work={readWork} items={items} kind="read" text={text} />
        <WorkRow label={text.writeWork} work={writeWork} items={items} kind="write" text={text} />
      </div>
      <dl className="metrics">
        <div><dt>{text.readWork}</dt><dd>{text.count(totals.readWork)}</dd></div>
        <div><dt>{text.writeWork}</dt><dd>{text.count(totals.writeWork)}</dd></div>
        <div><dt>{text.staleReads}</dt><dd className="bad">{totals.stale}</dd></div>
      </dl>
    </Card>
  );
}

export function IndexTableDemo({ language }: { language: Language; reducedMotion: boolean }) {
  const text = indexTableCopy[language];
  const { config, current, configure, controls } = useSimulation(indexTableModel, defaultIndexTableConfig, 2200);
  const labels = { items: text.items, lag: text.lag };

  return (
    <div className="demo ix-demo">
      <Card className="panel ix-intro">
        <p className="ix-key-point">{text.keyPoint}</p>
        <div className="ix-select">
          <Label htmlFor="ix-scenario">{text.scenario}</Label>
          <NativeSelect id="ix-scenario" value={config.scenario} onChange={event => {
            const scenario = scenarios.find(value => value === event.currentTarget.value);
            if (scenario) configure({ ...config, scenario });
          }}>
            {scenarios.map(scenario => <NativeSelectOption key={scenario} value={scenario}>{text.scenarios[scenario][0]}</NativeSelectOption>)}
          </NativeSelect>
        </div>
        <p className="muted">{text.scenarios[config.scenario][1]}</p>
      </Card>
      <SettingsForm fields={fields.map(field => ({ ...field, label: labels[field.key] }))} applied={config} defaults={defaultIndexTableConfig}
        language={language} onApply={({ items, lag }) => configure({ ...config, items, lag })} />
      <PlaybackControls {...controls} language={language} summary={text.summary(current)} />
      <Card className="panel">
        <h3>{text.scriptTitle}</h3>
        <p className="muted">{text.scriptHelp(config.lag)}</p>
        <ol className="ix-script">
          {scripts[config.scenario].map((operation, index) => (
            <li key={index} aria-current={index + 1 === current.step ? "step" : undefined}
              className={index < current.step ? "ix-done" : undefined}>
              <span>{index + 1}</span> {text.operation(operation, config.scenario)}
            </li>
          ))}
        </ol>
      </Card>
      <div className="comparison">
        <LanePanel title={text.direct} hint={text.directHint} state={current} lane="direct" scenario={config.scenario} text={text} />
        <LanePanel title={text.guarded} hint={text.guardedHint} state={current} lane="guarded" scenario={config.scenario} text={text} />
      </div>
      <Card className="panel observation">
        <h3>{text.observationTitle}</h3>
        <p>{text.observation(current, config.scenario)}</p>
      </Card>
    </div>
  );
}
