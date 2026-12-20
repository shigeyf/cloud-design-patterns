import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { useSimulation } from "../../simulation/useSimulation";
import { routingCopy, routingObservation } from "./copy";
import type { RoutingCopy } from "./copy";
import { defaultRoutingConfig, endpointsToKnow, routingModel, routingScript } from "./model";
import type { LaneState, RoutingScenario, RoutingState } from "./model";
import "./demo.css";

const scenarios: readonly RoutingScenario[] = ["split", "moved", "rollout"];

function Rules({ title, rules, current, edited, compare, text }: {
  title: string;
  rules: RoutingState["gatewayRules"];
  current: RoutingState["gatewayRules"];
  edited: number | null;
  compare: boolean;
  text: RoutingCopy;
}) {
  return (
    <div className="gateway-routing-rules">
      <p className="gateway-routing-caption">{title}</p>
      <ol>
        {rules.map((rule, index) => {
          const outdated = compare && rule.target !== current[index].target;
          const changed = edited === index;
          return (
            <li key={rule.pattern} className={changed ? "gateway-routing-edited" : outdated ? "gateway-routing-outdated" : undefined}>
              <code>{rule.pattern}</code>
              <span aria-hidden="true">→</span>
              <span>{text.backends[rule.target]}</span>
              {changed && <strong className="good">{text.ruleEdited}</strong>}
              {outdated && <strong className="bad">{text.ruleStale}</strong>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Lane({ kind, state, text }: { kind: "direct" | "gateway"; state: RoutingState; text: RoutingCopy }) {
  const lane: LaneState = state[kind];
  const viaGateway = kind === "gateway";
  const delivery = lane.last;
  const title = viaGateway ? text.gateway : text.direct;
  const address = delivery?.target ? state.backends.find(item => item.id === delivery.target)?.address ?? null : null;

  return (
    <Card as="section" aria-label={title} className="panel lane gateway-routing-lane">
      <h3>{title}</h3>
      <div className="gateway-routing-flow" data-request-flow={viaGateway ? "primary" : "baseline"}>
        <div className="gateway-routing-node">
          <strong>{text.client}</strong>
          <small>{viaGateway ? text.clientGateway : text.clientDirect}</small>
          {viaGateway
            ? <code>{text.entry}</code>
            : <Rules title={text.directRules} rules={state.clientRules} current={state.gatewayRules} edited={null} compare text={text} />}
        </div>
        {viaGateway && <>
          <span className="gateway-routing-link" aria-hidden="true">
            {delivery && <i key={state.step} className="gateway-routing-dot" />}
          </span>
          <div className="gateway-routing-node">
            <strong>{text.gatewayNode}</strong>
            <small>{text.gatewayNote}</small>
            <Rules title={text.gatewayRules} rules={state.gatewayRules} current={state.gatewayRules} edited={state.changedRule} compare={false} text={text} />
          </div>
        </>}
        <ul className="gateway-routing-backends">
          {state.backends.map(item => {
            const hit = delivery?.target === item.id ? delivery : null;
            return (
              <li key={item.id} className={`gateway-routing-backend gateway-routing-${item.status}${hit ? ` gateway-routing-hit-${hit.outcome}` : ""}`}>
                <span className="gateway-routing-connector" aria-hidden="true">
                  {hit && <i key={state.step} className={`gateway-routing-dot${viaGateway ? " gateway-routing-second" : ""}`} />}
                </span>
                <span className="gateway-routing-card">
                  <strong>{text.backends[item.id]}</strong>
                  <code>{item.address.replace(".", ".\u200b")}</code>
                  <small>{text.status[item.status]}</small>
                  {hit && <b className={hit.outcome === "ok" ? "good" : "bad"}>{text.marks[hit.outcome]}</b>}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
      <p className="gateway-routing-result">
        {delivery
          ? <>{text.last(delivery.path, address)}{" "}<strong className={delivery.outcome === "ok" ? "good" : "bad"}>{text.outcomes[delivery.outcome]}</strong></>
          : <span className="muted">{state.event?.kind === "change" ? text.changedNow : text.noRequest}</span>}
      </p>
      <dl className="metrics">
        <div><dt>{text.endpoints}</dt><dd>{viaGateway ? 1 : endpointsToKnow(state.clientRules)}</dd></div>
        <div><dt>{text.clientChanges}</dt><dd>{viaGateway ? 0 : state.changes}</dd></div>
        <div><dt>{text.missed}</dt><dd className={lane.missed > 0 ? "bad" : undefined}>{lane.missed}</dd></div>
      </dl>
    </Card>
  );
}

export function GatewayRoutingDemo({ language }: { language: Language }) {
  const text = routingCopy[language];
  const { config, current, configure, controls } = useSimulation(routingModel, defaultRoutingConfig, 1500);
  const script = routingScript(config.scenario);
  const describe = (index: number) => {
    const event = script[index];
    return event.kind === "request" ? text.requestEvent(event.path) : text.changes[event.key];
  };
  const outcome = (lane: LaneState) => lane.last ? text.outcomes[lane.last.outcome] : text.changedNow;
  const summary = current.event
    ? text.summary(describe(current.step - 1), outcome(current.direct), outcome(current.gateway))
    : text.ready;

  return (
    <div className="demo gateway-routing-demo">
      <Card className="panel gateway-routing-settings">
        <div className="gateway-routing-field">
          <Label htmlFor="gateway-routing-scenario">{text.scenario}</Label>
          <NativeSelect id="gateway-routing-scenario" value={config.scenario} onChange={event => {
            const scenario = scenarios.find(value => value === event.currentTarget.value);
            if (scenario) configure({ scenario });
          }}>
            {scenarios.map(scenario => <NativeSelectOption key={scenario} value={scenario}>{text.scenarios[scenario][0]}</NativeSelectOption>)}
          </NativeSelect>
        </div>
        <p className="muted">{text.scenarios[config.scenario][1]}</p>
        <p className="muted">{text.purpose}</p>
        <PlaybackControls {...controls} language={language} summary={summary} />
      </Card>
      <Card as="section" aria-label={text.scriptTitle} className="panel gateway-routing-script">
        <h3>{text.scriptTitle}</h3>
        <ol>
          {script.map((event, index) => (
            <li key={index} aria-current={index === current.step - 1 ? "step" : undefined}
              className={index < current.step ? "gateway-routing-done" : undefined}>
              <span className={`gateway-routing-kind${event.kind === "change" ? " gateway-routing-kind-change" : ""}`}>
                {event.kind === "change" ? text.change : text.request}
              </span>
              <span>{describe(index)}</span>
              {index === current.step - 1 && <strong className="step-badge">{text.current}</strong>}
            </li>
          ))}
        </ol>
      </Card>
      <div className="comparison">
        <Lane kind="direct" state={current} text={text} />
        <Lane kind="gateway" state={current} text={text} />
      </div>
      <Card as="section" aria-label={text.observation} className="panel observation">
        <p>{routingObservation(current, config.scenario, text)}</p>
      </Card>
    </div>
  );
}
