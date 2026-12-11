import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { ReactNode } from "react";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { RequestBatch } from "../../simulation/RequestBatch";
import { useSimulation } from "../../simulation/useSimulation";
import { sagaCopy, type SagaText } from "./copy";
import { consistency, defaultSagaConfig, sagaModel, sagaPlan, services, standing } from "./model";
import type { Fail, Lane, Local, Mode, SagaState, ServiceId } from "./model";
import "./demo.css";

const fails: readonly Fail[] = ["none", "payment", "shipment"];
const modes: readonly Mode[] = ["orchestration", "choreography"];
const marks: Record<Local, string> = { none: "–", committed: "●", failed: "✕", compensated: "↩" };
const verdictTone = { running: "wait", consistent: "good", inconsistent: "bad" } as const;

function Column({ service, lane, mode, state, text }: {
  service: ServiceId; lane: Lane; mode: Mode; state: SagaState; text: SagaText;
}) {
  const action = state[lane].last;
  const active = action !== null && action.phase !== "idle" && action.service === service ? action : null;
  const [down, up] = active ? text.wire(lane, mode, active) : ["", ""];
  const local = state[lane].services[service];
  return (
    <li className="sg-column">
      <div className="sg-wires">
        <RequestBatch key={`down-${state.step}`} stage={0} batches={[{ count: Number(active !== null), tone: "wait" }]} />
        <RequestBatch key={`up-${state.step}`} stage={1} returning batches={[{ count: Number(active !== null), tone: active?.ok ? "good" : "bad" }]} />
      </div>
      <small className="sg-call"><span>{active ? `↓ ${down}` : "\u00a0"}</span><span>{active ? `↑ ${up}` : "\u00a0"}</span></small>
      <div className={`sg-node sg-service${active ? " sg-touched" : ""}`}>
        <strong>{text.serviceName[service]}</strong>
        <span>{text.serviceRole}</span>
        <b className={`sg-local sg-${local}`}>{marks[local]} {text.local(service, local)}</b>
      </div>
    </li>
  );
}

function LaneView({ lane, mode, state, text }: { lane: Lane; mode: Mode; state: SagaState; text: SagaText }) {
  const data = state[lane];
  const key = lane === "plain" ? "plain" : mode;
  const [driverName, driverRole] = text.driver[key];
  const title = lane === "plain" ? text.plain : text.saga;
  const verdict = consistency(data);
  return (
    <Card as="section" className="panel lane sg-lane" aria-label={title}>
      <h3>{title}</h3>
      <p className="muted">{lane === "plain" ? text.plainHint : text.sagaHint}</p>
      <div className="sg-flow" data-request-flow={lane === "saga" ? "primary" : "baseline"}>
        <div className="sg-node sg-driver">
          <strong>{driverName}</strong>
          <span>{driverRole}</span>
          <small>{text.logTitle[key]}</small>
          <ul className="sg-log">
            {data.log.length === 0 ? <li className="muted">{text.emptyLog}</li> : data.log.map((event, index) => <li key={index}>{event}</li>)}
          </ul>
        </div>
        <ol className="sg-services">
          {services.map(service => <Column key={service} service={service} lane={lane} mode={mode} state={state} text={text} />)}
        </ol>
      </div>
      <p className="sg-message">{text.message(lane, mode, data.last)}</p>
      <dl className="metrics">
        <div><dt>{text.standing}</dt><dd className={verdict === "inconsistent" ? "bad" : undefined}>{standing(data).length}</dd></div>
        <div><dt>{text.compensations}</dt><dd className="wait">{data.compensations}</dd></div>
        <div><dt>{text.orderState}</dt><dd className={data.order === "failed" ? "bad" : undefined}>{text.order(data.order)}</dd></div>
      </dl>
      <p className={verdictTone[verdict]}><strong>{text.verdict(data)}</strong></p>
    </Card>
  );
}

function Choice<T extends string>({ id, label, value, options, labels, onChange }: {
  id: string; label: string; value: T; options: readonly T[]; labels: Record<T, [string, string]>; onChange(value: T): void;
}): ReactNode {
  return (
    <div className="sg-select">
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

export function SagaDemo({ language }: { language: Language; reducedMotion: boolean }) {
  const text = sagaCopy[language];
  const { config, current, configure, controls } = useSimulation(sagaModel, defaultSagaConfig, 2200);

  return (
    <div className="demo sg-demo">
      <Card className="panel sg-intro">
        <p className="sg-key-point">{text.keyPoint}</p>
        <div className="sg-controls">
          <Choice id="sg-fail" label={text.fail} value={config.fail} options={fails} labels={text.failOptions}
            onChange={fail => configure({ ...config, fail })} />
          <Choice id="sg-mode" label={text.mode} value={config.mode} options={modes} labels={text.modeOptions}
            onChange={mode => configure({ ...config, mode })} />
        </div>
      </Card>
      <PlaybackControls {...controls} language={language} summary={text.summary(current)} />
      <Card className="panel">
        <h3>{text.scriptTitle}</h3>
        <p className="muted">{text.scriptHelp}</p>
        <ol className="sg-script">
          {sagaPlan(config.fail).map((action, index) => (
            <li key={index} aria-current={index + 1 === current.step ? "step" : undefined}
              className={`${index < current.step ? "sg-done" : ""}${action.phase === "compensate" ? " sg-undo" : ""}`.trim() || undefined}>
              <span>{index + 1}</span> {text.step(action)}
            </li>
          ))}
        </ol>
      </Card>
      <div className="comparison">
        <LaneView lane="plain" mode={config.mode} state={current} text={text} />
        <LaneView lane="saga" mode={config.mode} state={current} text={text} />
      </div>
      <Card className="panel observation">
        <h3>{text.observationTitle}</h3>
        <p>{text.observation(current, config)}</p>
      </Card>
    </div>
  );
}
