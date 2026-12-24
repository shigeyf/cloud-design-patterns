import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { useSimulation } from "../../simulation/useSimulation";
import { AclScene } from "./AclScene";
import { copy, type AclCopy } from "./copy";
import {
  aclModel, affectedFeatures, consumers, defaultAclConfig, domainName, evaluateLane, maxFeatures, payloadsFor, phaseAt,
  type AclConfig, type LegacyChange, type Payload,
} from "./model";
import "./demo.css";

const changes: readonly LegacyChange[] = ["stable", "renamed", "status-added"];
const featureCounts = Array.from({ length: maxFeatures }, (_, index) => index + 1);
function Record({ payload, layered, text }: { payload: Payload; layered: boolean; text: AclCopy }) {
  const label = layered ? text.payloads[payload.kind]
    : payload.kind === "legacyRequest" ? text.directPayloads.request : text.directPayloads.response;
  if (payload.kind === "rejected") {
    return <div className="anti-corruption-layer-record" data-model="rejected"><p className="bad">{label}</p></div>;
  }
  return (
    <div className="anti-corruption-layer-record" data-model={payload.kind.startsWith("domain") ? "domain" : "legacy"}>
      <p>{label}</p>
      <dl>
        {payload.fields.map(({ name, value, changed }) => (
          <div key={name}>
            <dt><code>{name}</code></dt>
            <dd><code>{value}</code>{changed && <mark>{text.changedField}</mark>}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Lane({ title, note, layered, config, step, text }: {
  title: string; note: string; layered: boolean; config: AclConfig; step: number; text: AclCopy;
}) {
  const outcome = evaluateLane(config, step, layered);
  const payloads = payloadsFor(config, step, layered);
  return (
    <Card as="section" className="panel lane anti-corruption-layer-lane" aria-label={title}>
      <div className="anti-corruption-layer-heading">
        <h3>{title}</h3>
        <p className="muted">{note}</p>
      </div>
      <AclScene layered={layered} step={step} outcome={outcome} text={text} />
      <div className="anti-corruption-layer-records">
        {payloads.length > 0
          ? payloads.map(payload => <Record key={payload.kind} payload={payload} layered={layered} text={text} />)
          : <p className="muted">{text.idle}</p>}
      </div>
      <ul className="anti-corruption-layer-features" role="list">
        {outcome.features.map(({ id, state }) => {
          const reads = consumers.find(item => item.id === id)?.reads ?? [];
          return (
            <li key={id} data-state={state}>
              <strong>{text.featureNames[id]}</strong>
              <span className="muted">{text.reads}: {reads.map((field, index) => (
                <span key={field}>{index > 0 && ", "}<code>{layered ? domainName[field] : field}</code></span>
              ))}</span>
              <span className="anti-corruption-layer-state">{text.featureStates[state]}</span>
            </li>
          );
        })}
      </ul>
      <dl className="metrics">
        <div><dt>{text.metrics.spots}</dt><dd>{outcome.spots}</dd></div>
        <div><dt>{text.metrics.broken}</dt><dd className={outcome.broken > 0 ? "bad" : undefined}>{outcome.broken}</dd></div>
        <div><dt>{text.metrics.edited}</dt><dd>{outcome.edited}</dd></div>
      </dl>
    </Card>
  );
}

export function AntiCorruptionLayerDemo({ language }: { language: Language }) {
  const text = copy[language];
  const { config, current, configure, controls } = useSimulation(aclModel, defaultAclConfig, 1400);
  const phase = phaseAt(current.step);
  const observation = text.outcome(phase, config.change, affectedFeatures(config).length);
  return (
    <div className="demo anti-corruption-layer-demo">
      <p>{text.purpose}</p>
      <Card className="panel anti-corruption-layer-settings">
        <div className="anti-corruption-layer-field">
          <Label htmlFor="anti-corruption-layer-change">{text.scenario}</Label>
          <NativeSelect id="anti-corruption-layer-change" value={config.change} onChange={event => {
            const change = changes.find(value => value === event.currentTarget.value);
            if (change) configure({ ...config, change });
          }}>
            {changes.map(change => <NativeSelectOption key={change} value={change}>{text.changes[change][0]}</NativeSelectOption>)}
          </NativeSelect>
        </div>
        <div className="anti-corruption-layer-field">
          <Label htmlFor="anti-corruption-layer-features">{text.features}</Label>
          <NativeSelect id="anti-corruption-layer-features" aria-describedby="anti-corruption-layer-features-hint" value={config.features}
            onChange={event => configure({ ...config, features: Number(event.currentTarget.value) })}>
            {featureCounts.map(count => <NativeSelectOption key={count} value={count}>{count}</NativeSelectOption>)}
          </NativeSelect>
          <span className="muted" id="anti-corruption-layer-features-hint">{text.featuresHint}</span>
        </div>
        <p className="muted anti-corruption-layer-wide">{text.changes[config.change][1]}</p>
        <p className="muted anti-corruption-layer-wide">{text.instructions}</p>
      </Card>
      <PlaybackControls {...controls} language={language} summary={`${text.phaseSummary[phase]} ${observation}`} />
      <p className="muted anti-corruption-layer-legend">{text.sceneLegend}</p>
      <div className="comparison">
        <Lane title={text.without} note={text.withoutNote} layered={false} config={config} step={current.step} text={text} />
        <Lane title={text.withLayer} note={text.withNote} layered config={config} step={current.step} text={text} />
      </div>
      <Card as="section" className="panel observation" aria-labelledby="anti-corruption-layer-observation">
        <h3 id="anti-corruption-layer-observation">{text.observation}</h3>
        <p>{observation}</p>
        <p className="muted">{text.lesson}</p>
      </Card>
    </div>
  );
}
