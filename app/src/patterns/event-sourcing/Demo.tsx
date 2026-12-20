import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { RequestBatch } from "../../simulation/RequestBatch";
import { SettingsForm } from "../../simulation/SettingsForm";
import { useSimulation } from "../../simulation/useSimulation";
import { eventSourcingCopy, type EventSourcingText } from "./copy";
import { defaultEventSourcingConfig, eventSourcingModel, replayedCount, scripts } from "./model";
import type { EventSourcingState, Scenario } from "./model";
import "./demo.css";

const scenarios = Object.keys(scripts) as Scenario[];
const snapshotField = { key: "snapshotEvery", min: 0, max: 8 } as const;

function Node({ title, role, touched, absent, children }: {
  title: string; role: string; touched?: boolean; absent?: boolean; children?: React.ReactNode;
}) {
  return (
    <div className={`es-node${touched ? " es-touched" : ""}${absent ? " es-absent" : ""}`}>
      <strong>{title}</strong>
      <span>{role}</span>
      {children}
    </div>
  );
}

function Metric({ label, value, tone }: { label: string; value: string; tone: "good" | "bad" | "wait" }) {
  return <div><dt>{label}</dt><dd className={tone}>{value}</dd></div>;
}

function OverwriteLane({ state, text }: { state: EventSourcingState; text: EventSourcingText }) {
  const { step, last, balance, asked } = state;
  const question = last !== null && (last.operation.kind === "asOf" || last.operation.kind === "rebuild");
  return (
    <Card as="section" className="panel lane es-lane" aria-label={text.overwrite}>
      <h3>{text.overwrite}</h3>
      <p className="muted">{text.overwriteHint}</p>
      <div className="es-flow" data-request-flow="baseline">
        <Node title={text.client} role={text.clientRole} />
        <RequestBatch key={`in-${step}`} batches={[{ count: last ? 1 : 0, tone: question ? "good" : "wait" }]} />
        <small className="es-call">{last ? text.operation(last.operation) : "—"}</small>
        <Node title={text.row} role={text.rowRole} touched={last?.overwrite.kind === "updated"}>
          <ul>
            <li>{text.balance(balance)}</li>
            {last?.overwrite.kind === "updated" && <li className="bad">{text.previous(last.overwrite.before)}</li>}
          </ul>
        </Node>
        <RequestBatch key={`out-${step}`} stage={1} batches={[{ count: question ? 1 : 0, tone: "bad" }]} />
        <Node title={text.noHistory} role={text.noHistoryRole} absent />
      </div>
      <p className={last ? (question ? "bad" : "muted") : "muted"}>
        {last ? <><strong>{text.operation(last.operation)}</strong>: {text.overwriteResult(last.overwrite, last.operation)}</> : text.idle}
      </p>
      <dl className="metrics">
        <Metric label={text.historyKept} value="0" tone="bad" />
        <Metric label={text.questionsAnswered} value={`0 / ${asked}`} tone={asked > 0 ? "bad" : "good"} />
        <Metric label={text.replayedEvents} value="0" tone="good" />
      </dl>
    </Card>
  );
}

function SourcedLane({ state, text }: { state: EventSourcingState; text: EventSourcingText }) {
  const { step, last, events, snapshots, asked, replayed } = state;
  const outcome = last?.sourced;
  const replay = outcome ? outcome.replay : null;
  const appended = outcome?.kind === "appended" ? outcome.event.seq : null;
  const balance = events.reduce((sum, event) => sum + event.delta, 0);
  return (
    <Card as="section" className="panel lane es-lane" aria-label={text.sourced}>
      <h3>{text.sourced}</h3>
      <p className="muted">{text.sourcedHint}</p>
      <div className="es-flow" data-request-flow="primary">
        <Node title={text.client} role={text.clientRole} />
        <RequestBatch key={`in-${step}`} batches={[{ count: last ? 1 : 0, tone: outcome && outcome.kind !== "appended" ? "good" : "wait" }]} />
        <small className="es-call">{last ? text.operation(last.operation) : "—"}</small>
        <Node title={text.log} role={text.logRole} touched={appended !== null}>
          {events.length === 0 ? <p className="muted">{text.emptyLog}</p> : (
            <ol className="es-log">
              {events.flatMap(event => {
                const replayed = replay !== null && event.seq > replay.from && event.seq <= replay.to;
                const snapshot = snapshots.find(item => item.seq === event.seq);
                return [
                  <li key={event.seq} className={event.seq === appended ? "es-new" : replayed ? "es-replayed" : undefined}>
                    {text.event(event)}
                  </li>,
                  ...(snapshot ? [<li key={`snapshot-${event.seq}`} className="es-snapshot">{text.snapshot(snapshot.seq, snapshot.balance)}</li>] : []),
                ];
              })}
            </ol>
          )}
        </Node>
        <RequestBatch key={`replay-${step}`} stage={1} batches={[{ count: replay ? Math.min(replayedCount(replay), 8) : 0, tone: "good" }]} />
        <small className="es-call">{text.replayRange(replay)}</small>
        <Node title={text.derived} role={text.derivedRole} touched={outcome !== undefined}>
          <ul><li>{text.derivedValue(outcome, balance)}</li></ul>
        </Node>
      </div>
      <p className={outcome ? "good" : "muted"}>
        {last && outcome ? <><strong>{text.operation(last.operation)}</strong>: {text.sourcedResult(outcome)}</> : text.idle}
      </p>
      <dl className="metrics">
        <Metric label={text.historyKept} value={String(events.length)} tone="good" />
        <Metric label={text.questionsAnswered} value={`${asked} / ${asked}`} tone="good" />
        <Metric label={text.replayedEvents} value={String(replayed)} tone={replayed > 0 ? "wait" : "good"} />
      </dl>
    </Card>
  );
}

export function EventSourcingDemo({ language }: { language: Language; reducedMotion: boolean }) {
  const text = eventSourcingCopy[language];
  const { config, current, configure, controls } = useSimulation(eventSourcingModel, defaultEventSourcingConfig, 2200);

  return (
    <div className="demo es-demo">
      <Card className="panel es-intro">
        <p className="es-key-point">{text.keyPoint}</p>
        <div className="es-select">
          <Label htmlFor="es-scenario">{text.scenario}</Label>
          <NativeSelect id="es-scenario" value={config.scenario} onChange={event => {
            const scenario = scenarios.find(value => value === event.currentTarget.value);
            if (scenario) configure({ ...config, scenario });
          }}>
            {scenarios.map(scenario => <NativeSelectOption key={scenario} value={scenario}>{text.scenarios[scenario][0]}</NativeSelectOption>)}
          </NativeSelect>
        </div>
        <p className="muted">{text.scenarios[config.scenario][1]}</p>
      </Card>
      <SettingsForm fields={[{ ...snapshotField, label: text.snapshotEvery }]} applied={config} defaults={defaultEventSourcingConfig}
        language={language} onApply={({ snapshotEvery }) => configure({ ...config, snapshotEvery })} />
      <PlaybackControls {...controls} language={language} summary={text.summary(current)} />
      <Card className="panel">
        <h3>{text.scriptTitle}</h3>
        <p className="muted">{text.scriptHelp(config.snapshotEvery)}</p>
        <ol className="es-script">
          {scripts[config.scenario].map((operation, index) => (
            <li key={index} aria-current={index + 1 === current.step ? "step" : undefined}
              className={index < current.step ? "es-done" : undefined}>
              <span>{index + 1}</span> {text.operation(operation)}
            </li>
          ))}
        </ol>
      </Card>
      <div className="comparison">
        <OverwriteLane state={current} text={text} />
        <SourcedLane state={current} text={text} />
      </div>
      <Card className="panel observation">
        <h3>{text.observationTitle}</h3>
        <p>{text.observation(current, config.scenario)}</p>
      </Card>
    </div>
  );
}
