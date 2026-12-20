import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useId } from "react";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { SettingsForm } from "../../simulation/SettingsForm";
import type { NumberField } from "../../simulation/SettingsForm";
import { useSimulation } from "../../simulation/useSimulation";
import { ClaimDiagram } from "./ClaimDiagram";
import { claimCopy } from "./copy";
import type { ClaimText, ObservationKey } from "./copy";
import { claimModel, defaultClaimSettings, heldInBroker, orphanCount } from "./model";
import type { ClaimConfig, ClaimLane, ClaimScenario, ClaimSettings, ClaimState } from "./model";
import "./demo.css";

const fields = [
  { key: "limit", min: 1, max: 100 },
  { key: "payload", min: 1, max: 200 },
  { key: "retention", min: 1, max: 10 },
] as const satisfies readonly Omit<NumberField<keyof ClaimSettings>, "label">[];

const scenarios = ["mixed", "slow", "crash"] as const satisfies readonly ClaimScenario[];
const defaults: ClaimConfig = { scenario: "mixed", settings: defaultClaimSettings };
// Leave time for the longest particle path before the next step replaces it.
const playbackInterval = 2200;

function observationKey({ step, inline, claim }: ClaimState): ObservationKey {
  if (step === 0) return "idle";
  if (claim.redeemed?.result === "expired") return "expired";
  if (claim.crashes > 0) return "orphan";
  return inline.outcome === "rejected" ? "rejected" : "delivered";
}

function Lane({ lane, claim, step, size, limit, text }: {
  lane: ClaimLane; claim: boolean; step: number; size: number; limit: number; text: ClaimText;
}) {
  const title = claim ? text.claimTitle : text.inlineTitle;
  return (
    <Card as="section" className="panel lane" aria-label={title}>
      <h3>{title}</h3>
      <p className="muted">{claim ? text.claimDescription : text.inlineDescription}</p>
      <ClaimDiagram lane={lane} claim={claim} step={step} size={size} limit={limit} text={text} />
      <p>{claim ? text.claimStatus(lane, size, step) : text.inlineStatus(lane, size, limit, step)}</p>
      <dl className="metrics">
        <div><dt>{text.processed}</dt><dd className="good">{lane.processed}</dd></div>
        <div><dt>{text.rejectedCount}</dt><dd className="bad">{lane.rejected}</dd></div>
        <div><dt>{text.expiredCount}</dt><dd className="bad">{lane.expired}</dd></div>
        <div><dt>{text.crashes}</dt><dd className="bad">{lane.crashes}</dd></div>
        <div><dt>{text.orphans}</dt><dd className="wait">{orphanCount(lane)}</dd></div>
        <div><dt>{text.blobs}</dt><dd className="wait">{lane.blobs.length}</dd></div>
        <div><dt>{text.brokerTotal}</dt><dd>{lane.brokerTotal}</dd></div>
        <div><dt>{text.brokerHeld}</dt><dd>{heldInBroker(lane)}</dd></div>
      </dl>
      <p className="particle-legend" aria-hidden="true">
        <span className="good">● {claim ? text.legendReference : text.legendMessage}</span>
        {claim && <span className="wait">● {text.legendPayload}</span>}
        <span className="bad">● {text.legendFailure}</span>
      </p>
    </Card>
  );
}

export function ClaimCheckDemo({ language }: { language: Language }) {
  const text = claimCopy[language];
  const scenarioId = useId();
  const { config, current, configure, controls } = useSimulation(claimModel, defaults, playbackInterval);
  const { scenario, settings } = config;
  const { step, size, inline, claim } = current;
  const observation = text.observations[observationKey(current)];
  return (
    <div className="demo claim-demo">
      <Card className="panel settings">
        <p>{text.purpose}</p>
        <div className="field">
          <Label htmlFor={scenarioId}>{text.scenario}</Label>
          <NativeSelect id={scenarioId} value={scenario}
            onChange={event => configure({ ...config, scenario: scenarios.find(id => id === event.currentTarget.value) ?? "mixed" })}>
            {scenarios.map(id => <NativeSelectOption key={id} value={id}>{text.scenarios[id]}</NativeSelectOption>)}
          </NativeSelect>
        </div>
      </Card>
      <SettingsForm language={language} fields={fields.map(field => ({ ...field, label: text.fields[field.key] }))}
        applied={settings} defaults={defaultClaimSettings} onApply={values => configure({ scenario, settings: values })} />
      <PlaybackControls {...controls} language={language} summary={text.summary(current, settings.limit)} />
      <Card className="panel traffic">
        <strong>{step === 0 ? text.profile[scenario](settings) : text.stepPayload(size, settings.limit)}</strong>
        {step > 0 && <span className="muted">{text.profile[scenario](settings)}</span>}
        <p className="muted">{text.unitNote}</p>
      </Card>
      <div className="comparison">
        <Lane lane={inline} claim={false} step={step} size={size} limit={settings.limit} text={text} />
        <Lane lane={claim} claim step={step} size={size} limit={settings.limit} text={text} />
      </div>
      <Card className="panel observation">
        <h3>{text.observationTitle}</h3>
        <p>{typeof observation === "function" ? observation(size, settings.limit) : observation}</p>
      </Card>
    </div>
  );
}
