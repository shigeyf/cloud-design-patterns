import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { SettingsForm } from "../../simulation/SettingsForm";
import type { NumberField } from "../../simulation/SettingsForm";
import { useSimulation } from "../../simulation/useSimulation";
import { breakerModel, circuitDuringPlayback, defaultBreakerSettings, outageStart } from "./model";
import type { BreakerSettings, BreakerState, Calls, Circuit, Outcome, Phase } from "./model";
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
const flight = 650;
const thresholdHold = 300;
const attemptInterval = 2 * flight + thresholdHold + 100;

function AttemptDot({ path, delay, tone, number, onArrival }: {
  path: string; delay: number; tone: "good" | "wait" | "bad"; number?: number; onArrival?: () => void;
}) {
  return (
    <g className={`breaker-particle ${tone}${number === undefined ? "" : " breaker-numbered"}`}
      style={{ offsetPath: `path("${path}")`, animationDelay: `${delay}ms`, animationDuration: `${flight}ms` }}
      onAnimationEnd={onArrival}>
      <circle r={number === undefined ? 10 : 24} />
      {number !== undefined && <text y="10" textAnchor="middle">{number}</text>}
    </g>
  );
}

type DiagramProps = {
  attempts: readonly Outcome[]; retry: boolean; step: number; backendDown: boolean; attemptedPhase: Phase | null;
  circuit?: Circuit; settings: BreakerSettings; onResponse?: (completed: number) => void; text: BreakerCopy;
};

function Diagram({ attempts, retry, step, backendDown, attemptedPhase, circuit, settings, onResponse, text }: DiagramProps) {
  const cooldownLabel = circuit?.phase === "open" ? text.cooldownLabel(circuit.remaining, settings.cooldown) : undefined;
  const phaseDetail = circuit?.phase === "closed" ? `${circuit.failures} / ${settings.threshold}` : undefined;
  return (
    <svg className="diagram" viewBox="0 0 500 161" aria-hidden="true" data-request-flow={circuit ? "primary" : "baseline"}>
      <path className="route" d={`${forwardPath} M351 66 L360 72 L351 78`} />
      {circuit && <>
        <path className="route failure-route" d="M249 108 V134 M244 129 l10 10 m0 -10 l-10 10" />
        <text className="diagram-caption failure-caption" x="264" y="140">{text.rejected}</text>
        <rect className={`diagram-queue breaker-state breaker-${circuit.phase}`} x="166" y="36" width="166" height="72" rx="8" />
        <text x="249" y={cooldownLabel ? 56 : 63} textAnchor="middle">{text.phases[circuit.phase][0]}</text>
        <text className="diagram-caption" x="249" y={cooldownLabel ? 76 : 86} textAnchor="middle">
          {phaseDetail ?? text.phases[circuit.phase][1]}
        </text>
        {cooldownLabel && <text className="diagram-caption breaker-cooldown" x="249" y="98" textAnchor="middle">{cooldownLabel}</text>}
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
                tone={index > 0 || attemptedPhase === "half-open" ? "wait" : "good"} number={index + 1} />
              {outcome !== "blocked" && <AttemptDot path={responsePath} delay={delay + flight}
                tone={outcome === "failure" ? "bad" : "good"} onArrival={onResponse && (() => onResponse(index + 1))} />}
            </g>
          );
        })}
      </g>
    </svg>
  );
}

function Lane({ title, calls, status, ...diagram }: DiagramProps & {
  title: string; calls: Calls; status: string;
}) {
  const { attempts, attemptedPhase, text } = diagram;
  return (
    <Card as="section" className="panel lane" aria-label={title}>
      <h3>{title}</h3>
      <Diagram {...diagram} />
      <p className="muted">{status}</p>
      {attempts.length > 0
        ? <ol className="breaker-attempts" aria-label={text.timeline}>
            {attempts.map((outcome, index) => (
              <li key={index}>
                <strong>{index > 0 ? text.retryAttempt : attemptedPhase === "half-open" ? text.probeAttempt : text.firstAttempt}</strong>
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

export function BreakerDemo({ language, reducedMotion }: { language: Language; reducedMotion: boolean }) {
  const { config, current, previous, configure, controls } = useSimulation(breakerModel, defaultBreakerSettings, 2 * attemptInterval);
  const { step, backendDown, direct, attemptedPhase, nextCircuit, attempts, protected: guarded } = current;
  const [playback, setPlayback] = useState<{ frame: BreakerState; completed: number; opened: boolean }>();
  const progress = playback?.frame === current ? playback : undefined;
  const start = previous?.nextCircuit ?? nextCircuit;
  const completed = reducedMotion ? attempts.protected.length : progress?.completed ?? 0;
  const observed = circuitDuringPlayback(start, nextCircuit, attempts.protected.slice(0, completed));
  const reachedThreshold = observed.phase === "closed" && observed.failures >= config.threshold;
  const holdingThreshold = reachedThreshold && !reducedMotion && !progress?.opened;
  const circuit = reachedThreshold && !holdingThreshold ? nextCircuit : observed;
  const resultShown = !holdingThreshold && completed >= (
    start.phase === "open" ? 1 : attempts.protected.filter(outcome => outcome !== "blocked").length
  );

  useEffect(() => {
    if (reducedMotion || start.phase !== "open") return;
    // The cooldown follows a simulation tick, not the rejected request's animation.
    const timer = window.setTimeout(() => setPlayback({ frame: current, completed: 1, opened: false }), attemptInterval);
    return () => window.clearTimeout(timer);
  }, [current, reducedMotion, start.phase]);

  useEffect(() => {
    if (!holdingThreshold) return;
    const timer = window.setTimeout(() => setPlayback(state =>
      state?.frame === current ? { ...state, opened: true } : state), thresholdHold);
    return () => window.clearTimeout(timer);
  }, [current, holdingThreshold]);

  const text = breakerCopy[language];
  const observation = holdingThreshold ? text.thresholdMet
    : resultShown ? breakerObservation(current, text) : text.inProgress[circuit.phase];
  const counter = circuit.phase === "closed" ? text.consecutive(circuit.failures, config.threshold)
    : circuit.phase === "open" ? text.cooldownLabel(circuit.remaining, config.cooldown) : undefined;
  const recovery = resultShown ? breakerRecovery(current, text) : "";
  const retry = Boolean(config.retry);
  const phaseLabel = (phase: Phase) => text.phases[phase].join(": ");
  return (
    <div className="demo breaker-demo">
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
          backendDown={backendDown} attemptedPhase={null} settings={config} text={text} />
        <Lane title={text.guarded} calls={guarded} attempts={attempts.protected} step={step} retry={retry}
          backendDown={backendDown} attemptedPhase={attemptedPhase} circuit={circuit} settings={config} text={text}
          onResponse={completed => setPlayback({ frame: current, completed, opened: false })}
          status={[text.phaseStatus(attemptedPhase && phaseLabel(attemptedPhase), resultShown ? phaseLabel(nextCircuit.phase) : null),
            counter, recovery].filter(Boolean).join(" · ")} />
      </div>
      <Card className="panel observation">
        <h3>{text.observation}</h3>
        <p>{observation}</p>
        <p>{text.avoided(direct.failed - guarded.failed)} · {text.recoveryCost(current.blockedAfterRecovery)}</p>
      </Card>
    </div>
  );
}
