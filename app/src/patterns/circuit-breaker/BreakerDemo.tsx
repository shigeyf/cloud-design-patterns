import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { SettingsForm } from "../../simulation/SettingsForm";
import type { NumberField } from "../../simulation/SettingsForm";
import { useSimulation } from "../../simulation/useSimulation";
import { breakerModel, defaultBreakerSettings, outageStart } from "./model";
import type { BreakerSettings, Calls, Outcome, Phase } from "./model";
import { breakerCopy, breakerObservation, breakerRecovery, type BreakerCopy } from "./copy";
import "./demo.css";

const fields = [
  { key: "threshold", min: 1, max: 10 },
  { key: "cooldown", min: 1, max: 12 },
  { key: "outage", min: 1, max: 30 },
] as const satisfies readonly Omit<NumberField<keyof BreakerSettings>, "label">[];

const forwardPath = "M118 72 H360";
const rejectPath = "M118 72 H249 V134";
const responsePath = "M360 72 H118";
const flight = 420;
const attemptInterval = 950;

function AttemptDot({ path, delay, tone, number }: {
  path: string; delay: number; tone: "good" | "wait" | "bad"; number?: number;
}) {
  return (
    <g className={`breaker-particle ${tone}`}
      style={{ offsetPath: `path("${path}")`, animationDelay: `${delay}ms`, animationDuration: `${flight}ms` }}>
      <circle r="10" />
      {number !== undefined && <text y="4" textAnchor="middle">{number}</text>}
    </g>
  );
}

function Diagram({ guarded, attempts, retry, step, backendDown, phase, phaseDetail, text }: {
  guarded: boolean; attempts: readonly Outcome[]; retry: boolean; step: number; backendDown: boolean;
  phase: Phase; phaseDetail?: string; text: BreakerCopy;
}) {
  return (
    <svg className="diagram" viewBox="0 0 500 161" aria-hidden="true" data-request-flow={guarded ? "primary" : "baseline"}>
      <path className="route" d={`${forwardPath} M351 66 L360 72 L351 78`} />
      {guarded && <>
        <path className="route failure-route" d="M249 108 V134 M244 129 l10 10 m0 -10 l-10 10" />
        <text className="diagram-caption failure-caption" x="264" y="140">{text.rejected}</text>
        <rect className={`diagram-queue breaker-state breaker-${phase}`} x="166" y="36" width="166" height="72" rx="8" />
        <text x="249" y="63" textAnchor="middle">{text.phases[phase][0]}</text>
        <text className="diagram-caption" x="249" y="86" textAnchor="middle">
          {phaseDetail ?? text.phases[phase][1]}
        </text>
      </>}
      <rect className="diagram-node" x="10" y="46" width="108" height="52" rx="8" />
      <text x="64" y={retry ? 68 : 78} textAnchor="middle">{text.caller}</text>
      {retry && <text className="diagram-caption" x="64" y="90" textAnchor="middle">{text.callerRetry}</text>}
      <rect className={`diagram-node backend-node ${backendDown ? "backend-down" : "backend-healthy"}`} x="360" y="36" width="130" height="72" rx="8" />
      <text textAnchor="middle">
        <tspan x="425" y="58">{text.backend[0]}</tspan>
        <tspan x="425" y="78">{text.backend[1]}</tspan>
      </text>
      <text className="diagram-caption" x="425" y="98" textAnchor="middle">{backendDown ? text.down : text.healthy}</text>
      <g key={step}>
        {attempts.map((outcome, index) => {
          const delay = index * attemptInterval;
          return (
            <g key={index}>
              <AttemptDot path={outcome === "blocked" ? rejectPath : forwardPath} delay={delay}
                tone={index > 0 || phase === "half-open" ? "wait" : "good"} number={index + 1} />
              {outcome === "failure" && <AttemptDot path={responsePath} delay={delay + flight} tone="bad" />}
            </g>
          );
        })}
      </g>
    </svg>
  );
}

function Lane({ title, calls, step, status, guarded = false, retry, backendDown, phase, phaseDetail, attempts, text }: {
  title: string; calls: Calls; step: number; status: string; guarded?: boolean; backendDown: boolean;
  retry: boolean; phase: Phase; phaseDetail?: string; attempts: readonly Outcome[]; text: BreakerCopy;
}) {
  return (
    <Card as="section" className="panel lane" aria-label={title}>
      <h3>{title}</h3>
      <p className="muted">{status}</p>
      <Diagram guarded={guarded} attempts={attempts} retry={retry} step={step} backendDown={backendDown}
        phase={phase} phaseDetail={phaseDetail} text={text} />
      {attempts.length > 0
        ? <ol className="breaker-attempts" aria-label={text.timeline}>
            {attempts.map((outcome, index) => (
              <li key={index}>
                <strong>{index > 0 ? text.retryAttempt : phase === "half-open" ? text.probeAttempt : text.firstAttempt}</strong>
                {" — "}<span className={outcome === "success" ? "good" : "bad"}>{text.outcomes[outcome]}</span>
              </li>
            ))}
          </ol>
        : <p>{text.idle}</p>}
      <dl className="metrics">
        <div><dt>{text.forwarded}</dt><dd>{calls.forwarded}</dd></div>
        <div><dt>{text.failed}</dt><dd className="bad">{calls.failed}</dd></div>
        <div><dt>{text.blocked}</dt><dd className="wait">{calls.blocked}</dd></div>
      </dl>
    </Card>
  );
}

export function BreakerDemo({ language }: { language: Language }) {
  const { config, current, configure, controls } = useSimulation(breakerModel, defaultBreakerSettings, 2 * attemptInterval);
  const { step, backendDown, direct, attemptedPhase, nextCircuit, attempts, protected: guarded } = current;
  const text = breakerCopy[language];
  const observation = breakerObservation(current, text);
  const phase = attemptedPhase ?? nextCircuit.phase;
  const failures = phase === "closed"
    ? nextCircuit.phase === "closed" ? nextCircuit.failures : config.threshold
    : null;
  const progress = failures === null ? undefined : text.consecutive(failures, config.threshold);
  const recovery = breakerRecovery(current, text);
  const retry = Boolean(config.retry);
  const phaseLabel = (phase: Phase) => text.phases[phase].join(": ");
  return (
    <div className="demo">
      <SettingsForm fields={fields.map(field => ({ ...field, label: text.fields[field.key] }))}
        applied={config} defaults={defaultBreakerSettings} language={language}
        onApply={settings => configure({ ...settings, retry: config.retry })} />
      <Card className="panel traffic">
        <p>{text.purpose}</p>
        <Label><Input type="checkbox" checked={retry} aria-describedby="breaker-retry-help"
          onChange={event => configure({ ...config, retry: event.currentTarget.checked })} /> {text.retry}</Label>
        <p id="breaker-retry-help" className="muted">{text.retryHelp}</p>
      </Card>
      <PlaybackControls {...controls} language={language} summary={[text.summary(direct.forwarded, guarded.blocked), recovery, observation].filter(Boolean).join(" ")} />
      <Card className="panel traffic">
        <strong className={backendDown ? "bad" : "good"}>{text.backend.join(" ")}: {backendDown ? text.down : text.healthy}</strong>
        <span className="muted">{text.schedule(outageStart, config.outage)}</span>
        <p>{text.recoveryGuide}</p>
      </Card>
      <div className="comparison">
        <Lane title={text.direct} calls={direct} attempts={attempts.direct} step={step} status={text.directStatus(retry)} retry={retry}
          backendDown={backendDown} phase="closed" text={text} />
        <Lane title={text.guarded} calls={guarded} attempts={attempts.protected} step={step} guarded retry={retry}
          backendDown={backendDown} phase={phase} phaseDetail={failures === null ? undefined : `${failures} / ${config.threshold}`} text={text}
          status={[text.phaseStatus(attemptedPhase && phaseLabel(attemptedPhase), phaseLabel(nextCircuit.phase)), progress, recovery].filter(Boolean).join(" · ")} />
      </div>
      <Card className="panel observation">
        <h3>{text.observation}</h3>
        <p>{observation}</p>
        <p>{text.avoided(direct.failed - guarded.failed)} · {text.recoveryCost(current.blockedAfterRecovery)}</p>
      </Card>
    </div>
  );
}
