import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { useSimulation } from "../../simulation/useSimulation";
import { copy, type StranglerCopy } from "./copy";
import {
  defaultStranglerConfig, evaluateLane, narrate, normalizeConfig, sliceCounts, sliceIds, stranglerModel,
  type LaneOutcome, type StranglerConfig,
} from "./model";
import "./demo.css";

function Target({ kind, share, label }: { kind: "legacy" | "new"; share: number; label: string }) {
  return (
    <div className="strangler-fig-target" data-target={kind}>
      <strong>{label}</strong>
      <span className="strangler-fig-share">{share}%</span>
      <span className="strangler-fig-bar" aria-hidden="true"><i style={{ width: `${share}%` }} /></span>
    </div>
  );
}

function Route({ facade, outcome, text }: { facade: boolean; outcome: LaneOutcome; text: StranglerCopy }) {
  const [switchName, switchRole] = facade ? text.facadeNode : text.switchNode;
  return (
    <div className="strangler-fig-flow" data-request-flow={facade ? "primary" : "baseline"}>
      <div className="strangler-fig-route">
        <div className="strangler-fig-node">
          <strong>{text.users[0]}</strong>
          <small>{text.users[1]}</small>
        </div>
        <span className="strangler-fig-track" aria-hidden="true" />
        <div className="strangler-fig-node" data-kind={facade ? "facade" : "switch"}>
          <strong>{switchName}</strong>
          <small>{switchRole}</small>
        </div>
        <span className="strangler-fig-track" aria-hidden="true" />
        <div className="strangler-fig-targets">
          <Target kind="legacy" share={100 - outcome.newShare} label={text.legacy} />
          <Target kind="new" share={outcome.newShare} label={text.newSystem} />
        </div>
      </div>
    </div>
  );
}

function Lane({ title, note, facade, config, step, text }: {
  title: string; note: string; facade: boolean; config: StranglerConfig; step: number; text: StranglerCopy;
}) {
  const outcome = evaluateLane(config, step, facade);
  return (
    <Card as="section" className="panel lane strangler-fig-lane" aria-label={title}>
      <div className="strangler-fig-heading">
        <h3>{title}</h3>
        <p className="muted">{note}</p>
      </div>
      <Route facade={facade} outcome={outcome} text={text} />
      <div className="strangler-fig-table">
        <h4>{text.tableHeading}</h4>
        <ul role="list">
          {outcome.slices.map(slice => (
            <li key={slice.id} data-state={slice.state}>
              <strong>{text.sliceNames[slice.id]}</strong>
              <span className="muted">{text.trafficShare(slice.traffic)}</span>
              <span className="strangler-fig-route-chip" data-route={slice.route}>{text.routes[slice.route]}</span>
              <span className="strangler-fig-state">{text.sliceStates[slice.state]}</span>
            </li>
          ))}
        </ul>
      </div>
      <dl className="metrics">
        <div><dt>{text.metrics.newShare}</dt><dd>{outcome.newShare}%</dd></div>
        <div><dt>{text.metrics.impacted}</dt><dd className={outcome.impactedPeak > 0 ? "bad" : undefined}>{outcome.impactedPeak}%</dd></div>
        <div><dt>{text.metrics.rolledBack}</dt><dd>{outcome.rolledBack}</dd></div>
      </dl>
    </Card>
  );
}

export function StranglerFigDemo({ language }: { language: Language }) {
  const text = copy[language];
  const { config, current, configure, controls } = useSimulation(stranglerModel, defaultStranglerConfig);
  const names = sliceIds.map(id => text.sliceNames[id]);
  const narration = text.narrate(narrate(config, current.step), names);
  const hasDefect = config.defect > 0;
  return (
    <div className="demo strangler-fig-demo">
      <p>{text.purpose}</p>
      <Card className="panel strangler-fig-settings">
        <div className="strangler-fig-field">
          <Label htmlFor="strangler-fig-slices">{text.slicesLabel}</Label>
          <NativeSelect id="strangler-fig-slices" aria-describedby="strangler-fig-slices-hint" value={config.slices}
            onChange={event => {
              const slices = sliceCounts.find(count => count === Number(event.currentTarget.value));
              if (slices) configure(normalizeConfig({ ...config, slices }));
            }}>
            {sliceCounts.map(count => <NativeSelectOption key={count} value={count}>{count}</NativeSelectOption>)}
          </NativeSelect>
          <span className="muted" id="strangler-fig-slices-hint">{text.slicesHint}</span>
        </div>
        <div className="strangler-fig-field">
          <Label htmlFor="strangler-fig-defect">{text.defectLabel}</Label>
          <NativeSelect id="strangler-fig-defect" value={config.defect}
            onChange={event => configure(normalizeConfig({ ...config, defect: Number(event.currentTarget.value) }))}>
            <NativeSelectOption value={0}>{text.defectNone}</NativeSelectOption>
            {names.slice(0, config.slices).map((name, index) => <NativeSelectOption key={name} value={index + 1}>{name}</NativeSelectOption>)}
          </NativeSelect>
        </div>
        <p className="muted strangler-fig-wide">{text.defectHint(hasDefect)}</p>
        <p className="muted strangler-fig-wide">{text.instructions}</p>
      </Card>
      <PlaybackControls {...controls} language={language} summary={`${narration.without} ${narration.withFacade}`} />
      <div className="comparison">
        <Lane title={text.without} note={text.withoutNote} facade={false} config={config} step={current.step} text={text} />
        <Lane title={text.withFacade} note={text.withNote} facade config={config} step={current.step} text={text} />
      </div>
      <Card as="section" className="panel observation" aria-labelledby="strangler-fig-observation">
        <h3 id="strangler-fig-observation">{text.observation}</h3>
        <p>{text.without}: {narration.without}</p>
        <p>{text.withFacade}: {narration.withFacade}</p>
        <p className="muted">{text.lesson(hasDefect)}</p>
      </Card>
    </div>
  );
}
