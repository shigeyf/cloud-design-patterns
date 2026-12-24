import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { SettingsForm } from "../../simulation/SettingsForm";
import { useSimulation } from "../../simulation/useSimulation";
import { compensationCopy, type CompensationText } from "./copy";
import { CompensationScene } from "./CompensationScene";
import { compensationModel, defaultCompensationConfig, leftovers, scriptFor, steps, totals, verdict } from "./model";
import type { CompensationConfig, CompensationState, FailAt, Fault, Lane, StepId, Status } from "./model";
import "./demo.css";

const failAts: readonly FailAt[] = ["hotel", "car"];
const faults: readonly Fault[] = ["rejected", "lost"];
const fields = [{ key: "failures", min: 0, max: 3 }, { key: "retryLimit", min: 1, max: 5 }] as const;
const marks: Record<Status, string> = { idle: "–", booked: "●", failed: "✕", cancelled: "↩", corrected: "✎" };
const verdictTone = { running: "wait", settled: "good", unresolved: "bad" } as const;

function Column({ step, lane, state, config, text }: {
  step: StepId; lane: Lane; state: CompensationState; config: CompensationConfig; text: CompensationText;
}) {
  const action = state[lane].last;
  const active = action !== null && action.kind !== "idle" && action.step === step ? action : null;
  const [down, up] = active ? text.wire(lane, active, config.retryLimit) : ["", ""];
  const succeeded = active !== null && (active.kind === "forward" ? active.ok : active.result === "done");
  const item = state[lane].items[step];
  return (
    <li className="ct-column">
      <div className={`ct-step${active ? " ct-touched" : ""}`}>
        <strong><span className="ct-list-number">{steps.indexOf(step) + 1}</span> {text.stepName[step]}</strong>
        <span>{text.stepService[step]}</span>
        <b className={`ct-status ct-${item.status}`}>{marks[item.status]} {text.status(step, item.status)}</b>
        <small>{item.calls > 0 ? text.calls(item.calls, item.effects) : "\u00a0"}</small>
        {active && <small className="ct-call"><span>→ {down}</span><span className={succeeded ? "good" : "bad"}>← {up}</span></small>}
      </div>
    </li>
  );
}

function LaneView({ lane, state, config, text, reducedMotion }: {
  lane: Lane; state: CompensationState; config: CompensationConfig; text: CompensationText; reducedMotion: boolean;
}) {
  const data = state[lane];
  const [driverName, driverRole] = text.driver[lane];
  const result = verdict(data, state.step >= scriptFor(lane, config).length);
  const { calls, effects } = totals(data);
  const title = lane === "naive" ? text.naive : text.safe;
  return (
    <Card as="section" className="panel lane ct-lane" aria-label={title}>
      <h3>{title}</h3>
      <p className="muted">{lane === "naive" ? text.naiveHint : text.safeHint}</p>
      <div className="ct-flow" data-request-flow={lane === "safe" ? "primary" : "baseline"}>
        <div className="ct-driver">
          <strong>{driverName}</strong>
          <span>{driverRole}</span>
        </div>
        <CompensationScene state={data} config={config} step={state.step} reducedMotion={reducedMotion} />
        <p className="ct-legend">{text.trafficLegend}</p>
        <ol className="ct-steps">
          {steps.map(step => <Column key={step} step={step} lane={lane} state={state} config={config} text={text} />)}
        </ol>
      </div>
      <p className="ct-message">{text.message(lane, data.last, config, data)}</p>
      <dl className="metrics">
        <div><dt>{text.leftovers}</dt><dd className={result === "unresolved" ? "bad" : undefined}>{leftovers(data).length}</dd></div>
        <div><dt>{text.callsMetric}</dt><dd className="wait">{calls}</dd></div>
        <div><dt>{text.effectsMetric}</dt><dd>{effects}</dd></div>
      </dl>
      <p className={verdictTone[result]}><strong>{text.verdict(result, data)}</strong></p>
    </Card>
  );
}

function Choice<T extends string>({ id, label, value, options, labels, onChange }: {
  id: string; label: string; value: T; options: readonly T[]; labels: Record<T, [string, string]>; onChange(value: T): void;
}) {
  return (
    <div className="ct-select">
      <Label htmlFor={id}>{label}</Label>
      <NativeSelect id={id} value={value} onChange={event => {
        const next = options.find(option => option === event.currentTarget.value);
        if (next) onChange(next);
      }}>
        {options.map(option => <NativeSelectOption key={option} value={option}>{labels[option][0]}</NativeSelectOption>)}
      </NativeSelect>
      <p className="muted">{labels[value][1]}</p>
    </div>
  );
}

export function CompensatingTransactionDemo({ language, reducedMotion }: { language: Language; reducedMotion: boolean }) {
  const text = compensationCopy[language];
  const { config, current, configure, controls } = useSimulation(compensationModel, defaultCompensationConfig, 2200);

  return (
    <div className="demo ct-demo">
      <Card className="panel ct-intro">
        <p className="ct-key-point">{text.keyPoint}</p>
        <div className="ct-controls">
          <Choice id="ct-fail-at" label={text.failAt} value={config.failAt} options={failAts} labels={text.failAtOptions}
            onChange={failAt => configure({ ...config, failAt })} />
          <Choice id="ct-fault" label={text.fault} value={config.fault} options={faults} labels={text.faultOptions}
            onChange={fault => configure({ ...config, fault })} />
        </div>
        <p className="muted">{text.settingsHelp}</p>
      </Card>
      <SettingsForm fields={[{ ...fields[0], label: text.failures }, { ...fields[1], label: text.retryLimit }]}
        applied={config} defaults={defaultCompensationConfig} language={language}
        onApply={({ failures, retryLimit }) => configure({ ...config, failures, retryLimit })} />
      <PlaybackControls {...controls} language={language} summary={text.summary(current)} />
      <Card className="panel">
        <h3>{text.scriptTitle}</h3>
        <p className="muted">{text.scriptHelp}</p>
        <ol className="ct-script">
          {scriptFor("safe", config).map((action, index) => (
            <li key={index} aria-current={index + 1 === current.step ? "step" : undefined}
              className={`${index < current.step ? "ct-done" : ""}${action.kind === "undo" ? " ct-undo" : ""}`.trim() || undefined}>
              <span>{index + 1}</span> {text.script(action, "safe")}
            </li>
          ))}
        </ol>
      </Card>
      <div className="comparison">
        <LaneView lane="naive" state={current} config={config} text={text} reducedMotion={reducedMotion} />
        <LaneView lane="safe" state={current} config={config} text={text} reducedMotion={reducedMotion} />
      </div>
      <Card className="panel observation">
        <h3>{text.observationTitle}</h3>
        <p>{text.observation(current, config)}</p>
      </Card>
    </div>
  );
}
