import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { CSSProperties } from "react";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { useSimulation } from "../../simulation/useSimulation";
import { AggregationScene } from "./AggregationScene";
import { aggregationCopy } from "./copy";
import type { AggregationCopy } from "./copy";
import { aggregationModel, defaultAggregationConfig, directView, gatewayView, planAggregation, services } from "./model";
import type { Call, ClientStyle, Condition, GatewayPlan, LaneView, Plan, Policy, Segment } from "./model";
import "./demo.css";

const conditions: readonly Condition[] = ["healthy", "slow", "failing"];
const policies: readonly Policy[] = ["partial", "strict"];
const styles: readonly ClientStyle[] = ["sequential", "parallel"];
const legendKinds = ["slow", "fast", "work", "wait"] as const;

type Row = { key: string; label: string; segments: readonly Segment[]; end: number; outcome?: Call["outcome"]; slowest?: boolean };
type Tile = { id: string; label: string; state: keyof AggregationCopy["tile"] };

function Bars({ segments, horizon, clock }: { segments: readonly Segment[]; horizon: number; clock: number }) {
  return (
    <>
      {segments.map(({ kind, from, to }) => {
        const visible = Math.min(to, clock) - from;
        return visible > 0 && (
          <span key={`${kind}-${from}`} className={`gateway-aggregation-seg gateway-aggregation-${kind}`}
            style={{ left: `${from / horizon * 100}%`, width: `${visible / horizon * 100}%` }} />
        );
      })}
    </>
  );
}

function Lane({ kind, plan, clock, previous, text, reducedMotion }: {
  kind: "direct" | "gateway"; plan: Plan; clock: number; previous: number; text: AggregationCopy; reducedMotion: boolean;
}) {
  const viaGateway = kind === "gateway";
  const gateway: GatewayPlan = plan.gateway;
  const view: LaneView = viaGateway ? gatewayView(gateway, clock) : directView(plan.direct, clock);
  const calls = viaGateway ? gateway.calls : plan.direct.calls;
  const callRows: Row[] = calls.map(call => ({
    key: call.id,
    label: (viaGateway ? text.gatewayRow : text.directRow)(text.services[call.id]),
    segments: call.segments, end: call.end, outcome: call.outcome, slowest: viaGateway && call.id === gateway.slowest,
  }));
  const rows: Row[] = viaGateway
    ? [{ key: "request", label: text.rowRequest, segments: gateway.request.segments, end: gateway.settled }, ...callRows]
    : callRows;
  const tiles: Tile[] = services.map(id => {
    const call = calls.find(item => item.id === id);
    const done = viaGateway ? view.settled !== null : call !== undefined && clock >= call.end;
    const state = !done ? "pending"
      : call?.outcome !== "ok" ? "missing"
      : viaGateway && gateway.response === "error" ? "error" : "shown";
    return { id, label: text.services[id], state };
  });
  const title = viaGateway ? text.gateway : text.direct;
  const result = view.settled === null ? null : viaGateway ? text.responses[gateway.response] : text.directResult(view.parts);

  return (
    <Card as="section" aria-label={title} className="panel lane gateway-aggregation-lane">
      <h3>{title}</h3>
      <AggregationScene kind={kind} plan={plan} clock={clock} previous={previous} text={text} reducedMotion={reducedMotion} />
      <div className="gateway-aggregation-chart" data-request-flow={viaGateway ? "primary" : "baseline"}
        style={{ "--now": clock / plan.horizon * 100 } as CSSProperties}>
        <ul className="gateway-aggregation-rows">
          {rows.map(row => (
            <li key={row.key} className={`gateway-aggregation-row${row.key === "request" ? " gateway-aggregation-request" : ""}`}>
              <span className="gateway-aggregation-label">{row.label}</span>
              <span className="gateway-aggregation-track" aria-hidden="true">
                <Bars segments={row.segments} horizon={plan.horizon} clock={clock} />
              </span>
              <span className="gateway-aggregation-tag">
                {row.outcome && clock >= row.end && <span className={row.outcome === "ok" ? "good" : "bad"}>{text.outcomes[row.outcome]}</span>}
                {row.slowest && view.settled !== null && <small className="wait">{text.slowest}</small>}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="gateway-aggregation-screen">
        <p className="gateway-aggregation-caption">{text.tilesTitle}</p>
        <ul>
          {tiles.map(tile => (
            <li key={tile.id} className={`gateway-aggregation-tile gateway-aggregation-tile-${tile.state}`}>
              <strong>{tile.label}</strong>
              <span>{text.tile[tile.state]}</span>
            </li>
          ))}
        </ul>
      </div>
      <p className="gateway-aggregation-result">{result ?? <span className="muted">{"\u00a0"}</span>}</p>
      <dl className="metrics">
        <div><dt>{text.slowRequests}</dt><dd>{view.sent}</dd></div>
        <div><dt>{text.settled}</dt><dd>{view.settled === null ? text.notYet : text.ms(view.settled)}</dd></div>
        <div><dt>{text.parts}</dt><dd>{view.parts} / 3</dd></div>
      </dl>
    </Card>
  );
}

function Choice<Value extends string>({ id, label, hint, value, options, labels, onChange }: {
  id: string; label: string; hint?: string; value: Value; options: readonly Value[]; labels: Record<Value, string>; onChange(value: Value): void;
}) {
  return (
    <div className="gateway-aggregation-field">
      <Label htmlFor={id}>{label}</Label>
      <NativeSelect id={id} value={value} onChange={event => {
        const next = options.find(option => option === event.currentTarget.value);
        if (next) onChange(next);
      }}>
        {options.map(option => <NativeSelectOption key={option} value={option}>{labels[option]}</NativeSelectOption>)}
      </NativeSelect>
      {hint && <small className="muted">{hint}</small>}
    </div>
  );
}

export function GatewayAggregationDemo({ language, reducedMotion }: { language: Language; reducedMotion: boolean }) {
  const text = aggregationCopy[language];
  const { config, current, previous, configure, controls } = useSimulation(aggregationModel, defaultAggregationConfig, 700);
  const plan = planAggregation(config);
  const { clock, complete, step } = current;
  const observation = step === 0 ? text.ready : complete ? text.result(config, plan) : text.watch[config.condition];
  const names = (values: readonly Condition[]) => Object.fromEntries(values.map(value => [value, text.conditions[value][0]])) as Record<Condition, string>;

  return (
    <div className="demo gateway-aggregation-demo">
      <Card className="panel gateway-aggregation-settings">
        <div className="gateway-aggregation-fields">
          <Choice id="gateway-aggregation-condition" label={text.conditionLabel} value={config.condition} options={conditions}
            labels={names(conditions)} onChange={condition => configure({ ...config, condition })} />
          <Choice id="gateway-aggregation-policy" label={text.policyLabel} hint={text.policyHint} value={config.policy} options={policies}
            labels={text.policies} onChange={policy => configure({ ...config, policy })} />
          <Choice id="gateway-aggregation-style" label={text.styleLabel} hint={text.styleHint} value={config.clientStyle} options={styles}
            labels={text.styles} onChange={clientStyle => configure({ ...config, clientStyle })} />
        </div>
        <p className="muted">{text.conditions[config.condition][1]}</p>
        <p className="muted">{text.purpose}</p>
        <p className="muted">{text.assumptions}</p>
        <PlaybackControls {...controls} language={language}
          summary={text.summary(clock, directView(plan.direct, clock), gatewayView(plan.gateway, clock))} />
      </Card>
      <div className="gateway-aggregation-clock" aria-hidden="true">
        <span className="step-badge">{text.clock}: {text.ms(clock)}</span>
        <ul className="gateway-aggregation-legend">
          {legendKinds.map(kind => <li key={kind}><i className={`gateway-aggregation-swatch gateway-aggregation-${kind}`} />{text.legend[kind]}</li>)}
        </ul>
      </div>
      <p className="muted">{text.sceneHelp}</p>
      <div className="comparison">
        <Lane kind="direct" plan={plan} clock={clock} previous={previous?.clock ?? clock} text={text} reducedMotion={reducedMotion} />
        <Lane kind="gateway" plan={plan} clock={clock} previous={previous?.clock ?? clock} text={text} reducedMotion={reducedMotion} />
      </div>
      <Card as="section" aria-label={text.observation} className="panel observation">
        <p>{observation}</p>
      </Card>
    </div>
  );
}
