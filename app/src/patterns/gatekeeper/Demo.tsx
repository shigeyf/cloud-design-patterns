import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useMemo } from "react";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { useSimulation } from "../../simulation/useSimulation";
import { caption, copy, type GatekeeperCopy } from "./copy";
import { backends, defaultSettings, gatekeeperModel, replay, scenarios } from "./model";
import type { Backend, GatekeeperState, Lane, Outcome, Request } from "./model";
import "./demo.css";

type Tone = "good" | "bad" | "wait";
type LaneName = "without" | "with";

const outcomeTone: Record<Outcome, Tone> = { served: "good", exposed: "bad", rejected: "wait", blocked: "wait" };

function Hop({ tone, step }: { tone?: Tone; step: number }) {
  return (
    <span className={`gk-hop${tone ? ` active ${tone}` : ""}`} aria-hidden="true">
      {tone && <i key={step} className={`gk-chip ${tone}`} />}
    </span>
  );
}

/** The front door hop carries every request; the inner hop only carries what the gatekeeper let through. */
function hopTones(request: Request | null, outcome: Outcome | null, name: LaneName): [Tone | undefined, Tone | undefined] {
  if (!request || !outcome || (name === "with" && request.route === "direct")) return [undefined, undefined];
  const tone = outcomeTone[outcome];
  if (name === "without") return [tone, undefined];
  return [tone, outcome === "rejected" ? undefined : tone];
}

function LaneCard({ name, title, hint, states, step, backend, text }: {
  name: LaneName; title: string; hint: string; states: readonly GatekeeperState[]; step: number; backend: Backend; text: GatekeeperCopy;
}) {
  const { last, ...lanes } = states[step];
  const lane: Lane = lanes[name];
  const [front, inner] = hopTones(last, lane.outcome, name);
  const gated = name === "with";
  const reachable = !gated || backend === "public";
  const directActive = gated && last?.route === "direct" && lane.outcome !== null;
  return (
    <Card as="section" className="panel lane gk-lane" aria-label={title}>
      <h3>{title}</h3>
      <p>{hint}</p>
      <div className={`gk-flow${gated ? " gated" : ""}`} data-request-flow={gated ? "primary" : "baseline"}>
        <div className="gk-node">
          <strong>{text.client}</strong>
          <small>{text.clientRole}</small>
        </div>
        <Hop tone={front} step={step} />
        {gated && <>
          <div className="gk-node gk-gate">
            <strong>{text.gatekeeper}</strong>
            <small>{text.gatekeeperRole}</small>
          </div>
          <Hop tone={inner} step={step} />
        </>}
        <div className={`gk-node gk-backend ${reachable ? "open" : "closed"}`}>
          <strong>{text.backend}</strong>
          <small>{text.backendRole}</small>
          <span>{text.exposure}: <b className={reachable ? "bad" : "good"}>{!gated ? text.exposed : reachable ? text.leftPublic : text.hidden}</b></span>
        </div>
      </div>
      {gated && (
        <p className={`gk-bypass${directActive && lane.outcome ? ` ${outcomeTone[lane.outcome]}` : ""}`}>
          {text.directPath}: <b className={reachable ? "bad" : "good"}>{reachable ? text.outcomes.exposed : text.outcomes.blocked}</b>
        </p>
      )}
      <p className="gk-caption">
        {last && lane.outcome ? <>
          <span className="gk-request">{text.lastRequest}: {text.describe(text.kinds[last.kind], text.routes[last.route])}</span>
          <b className={outcomeTone[lane.outcome]}>{text.outcomes[lane.outcome]}</b>
          {" "}{caption(text, last, lane.outcome, name)}
        </> : text.ready}
      </p>
      <dl className="metrics">
        <div><dt>{text.metrics.reached}</dt><dd>{lane.reached}</dd></div>
        <div><dt>{text.metrics.harmful}</dt><dd>{lane.harmful}</dd></div>
        <div><dt>{text.metrics.stopped}</dt><dd>{lane.stopped}</dd></div>
      </dl>
      {step > 0 && <ol className="gk-log" aria-label={text.stepLog}>
        {states.slice(1, step + 1).flatMap((entry, index) => {
          const outcome = entry[name].outcome;
          return entry.last && outcome
            ? [<li key={index}>{text.describe(text.kinds[entry.last.kind], text.routes[entry.last.route])}: {caption(text, entry.last, outcome, name)}</li>]
            : [];
        })}
      </ol>}
    </Card>
  );
}

export function GatekeeperDemo({ language }: { language: Language; reducedMotion: boolean }) {
  const text = copy[language];
  const { config, current, configure, controls } = useSimulation(gatekeeperModel, defaultSettings, 1600);
  const states = useMemo(() => replay(config, current.step), [config, current.step]);
  const done = gatekeeperModel.isComplete?.(current) ?? false;
  const summary = current.last && current.with.outcome ? caption(text, current.last, current.with.outcome, "with") : text.ready;
  return (
    <div className="demo gk-demo">
      <Card className="panel settings">
        <p>{text.intro}</p>
        <div className="field-grid">
          <div className="field">
            <Label htmlFor="gk-scenario">{text.scenarioLabel}</Label>
            <NativeSelect id="gk-scenario" value={config.scenario}
              onChange={event => configure({ ...config, scenario: scenarios.find(value => value === event.currentTarget.value) ?? config.scenario })}>
              {scenarios.map(scenario => <NativeSelectOption key={scenario} value={scenario}>{text.scenarios[scenario][0]}</NativeSelectOption>)}
            </NativeSelect>
          </div>
          <div className="field">
            <Label htmlFor="gk-backend">{text.backendLabel}</Label>
            <NativeSelect id="gk-backend" value={config.backend}
              onChange={event => configure({ ...config, backend: backends.find(value => value === event.currentTarget.value) ?? config.backend })}>
              {backends.map(backend => <NativeSelectOption key={backend} value={backend}>{text.backends[backend]}</NativeSelectOption>)}
            </NativeSelect>
          </div>
        </div>
        <p className="muted">{text.scenarios[config.scenario][1]}</p>
      </Card>
      <PlaybackControls {...controls} language={language} summary={summary} />
      <div className="comparison">
        <LaneCard name="without" title={text.without} hint={text.withoutHint} states={states} step={current.step} backend={config.backend} text={text} />
        <LaneCard name="with" title={text.withPattern} hint={text.withHint} states={states} step={current.step} backend={config.backend} text={text} />
      </div>
      <Card as="section" className="panel observation">
        <h3>{text.observationTitle}</h3>
        <p>{current.step === 0 ? text.observationReady : done ? text.observation(config.scenario, config.backend, current.without.harmful, current.with.harmful) : text.keyPoint}</p>
      </Card>
    </div>
  );
}
