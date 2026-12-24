import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { SettingsForm } from "../../simulation/SettingsForm";
import { useSimulation } from "../../simulation/useSimulation";
import { indexTableCopy, type IndexTableText } from "./copy";
import { IndexScene } from "./IndexScene";
import { defaultIndexTableConfig, indexTableModel, scripts } from "./model";
import type { IndexTableState, Scenario } from "./model";
import "./demo.css";

const scenarios = Object.keys(scripts) as Scenario[];
const fields = [
  { key: "items", min: 1, max: 100 },
  { key: "lag", min: 0, max: 4 },
] as const;

type Lane = "direct" | "guarded";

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

function Flow({ state, lane, scenario, text, reducedMotion }: { state: IndexTableState; lane: Lane; scenario: Scenario; text: IndexTableText; reducedMotion: boolean }) {
  const guarded = lane === "guarded";
  const missing = state.matches - state.indexMatches;
  return (
    <div className="ix-flow">
      <div className="ix-scene">
        <IndexScene state={state} lane={lane} reducedMotion={reducedMotion} />
        <div className="ix-scene-label ix-label-app" aria-hidden="true">{text.app}</div>
        {guarded && <div className="ix-scene-label ix-label-index" aria-hidden="true">{text.index}</div>}
        <div className="ix-scene-label ix-label-data" aria-hidden="true">{text.data}</div>
      </div>
      <p className="ix-legend" aria-hidden="true">
        {text.trafficLegend.map((label, index) => <span key={label} data-tone={index}>● {label}</span>)}
      </p>
      <div className="ix-details">
        <div>
          <strong>{text.app}</strong><span>{text.appRole}</span>
        </div>
        <div>
          <strong>{guarded ? text.index : text.noIndex}</strong>
          {guarded && <><span>{text.indexRole}</span><span>{text.indexMeta(state, scenario)}</span>
            <span>{text.indexCall(state, scenario)}</span>
            {missing > 0 && <b className="bad">{text.staleBadge(missing)}</b>}</>}
        </div>
        <div>
          <strong>{text.data}</strong><span>{text.dataRole}</span>
          <span>{text.dataMeta(state, scenario)}</span><span>{text.dataCall(state, lane, scenario)}</span>
        </div>
      </div>
      <p className="ix-sync">
        <strong>{text.maintainer}</strong> {text.maintainerStatus(state, lane)}
      </p>
    </div>
  );
}

function LanePanel({ title, hint, state, lane, scenario, text, reducedMotion }: {
  title: string; hint: string; state: IndexTableState; lane: Lane; scenario: Scenario; text: IndexTableText; reducedMotion: boolean;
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
      <Flow state={state} lane={lane} scenario={scenario} text={text} reducedMotion={reducedMotion} />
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

export function IndexTableDemo({ language, reducedMotion }: { language: Language; reducedMotion: boolean }) {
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
        <LanePanel title={text.direct} hint={text.directHint} state={current} lane="direct" scenario={config.scenario} text={text} reducedMotion={reducedMotion} />
        <LanePanel title={text.guarded} hint={text.guardedHint} state={current} lane="guarded" scenario={config.scenario} text={text} reducedMotion={reducedMotion} />
      </div>
      <Card className="panel observation">
        <h3>{text.observationTitle}</h3>
        <p>{text.observation(current, config.scenario)}</p>
      </Card>
    </div>
  );
}
