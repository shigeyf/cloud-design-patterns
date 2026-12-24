import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { useSimulation } from "../../simulation/useSimulation";
import { BffScene } from "./BffScene";
import { bffCopy } from "./copy";
import type { BffCopy } from "./copy";
import { bffModel, defaultBffConfig, scenarios } from "./model";
import type { BffConfig, BffState, ClientId, ClientState } from "./model";
import { laneStatus, metricValues, observation } from "./status";
import "./demo.css";

const clientIds = ["web", "mobile"] as const satisfies readonly ClientId[];

function Meter({ client, text }: { client: ClientState; text: BffCopy }) {
  const response = client.last;
  if (!response) return <span className="muted">{text.noRequest}</span>;
  if (response.failed) return <span className="bad">{text.failedResponse}</span>;
  const cells = Array.from({ length: response.sent }, (_, index) => index < response.used);
  return (
    <>
      <span className="backends-for-frontends-meter" role="img" aria-label={text.meterLabel(response.sent, response.used)}>
        {cells.map((used, index) => <i key={index} className={used ? "good" : "bad"} />)}
      </span>
      <span className="muted">
        {text.received} {text.units(response.sent)} / {text.used} {text.units(response.used)}
      </span>
    </>
  );
}

function BackendNode({ name, hint, contract }: { name: string; hint: string; contract?: string }) {
  return (
    <div className="backends-for-frontends-node backends-for-frontends-backend">
      <strong>{name}</strong>
      <span className="muted">{hint}</span>
      {contract && <span className="backends-for-frontends-chip">{contract}</span>}
    </div>
  );
}

function Lane({ shared, state, config, text, reducedMotion }: { shared: boolean; state: BffState; config: BffConfig; text: BffCopy; reducedMotion: boolean }) {
  const lane = shared ? state.shared : state.bff;
  const scenario = text.scenarios[config.scenario];
  const metrics = metricValues(config, lane);
  const event = state.event;
  const showContract = config.scenario === "web-change";
  return (
    <Card as="section" className="panel lane backends-for-frontends-lane" aria-label={shared ? text.shared : text.bff}>
      <h3>{shared ? text.shared : text.bff}</h3>
      <p className="muted">{shared ? text.sharedHint : text.bffHint}</p>
      <BffScene shared={shared} state={state} lane={lane} text={text} reducedMotion={reducedMotion} />
      <ul className="backends-for-frontends-clients" role="list" aria-label={text.clientList}>
        {clientIds.map(id => (
          <li key={id} className="backends-for-frontends-node backends-for-frontends-client"
            data-active={event?.kind === "request" && event.client === id ? "" : undefined}>
            <strong>{text.clients[id]}</strong>
            <Meter client={lane[id]} text={text} />
          </li>
        ))}
      </ul>
      <div className="backends-for-frontends-backends">
        {shared
          ? <BackendNode name={text.sharedBackend} hint={text.sharedBackendHint} contract={showContract ? text.contract(lane.contract.web) : undefined} />
          : clientIds.map(id => (
              <BackendNode key={id} name={text.bffNames[id]} hint={text.bffHints[id]} contract={showContract ? text.contract(lane.contract[id]) : undefined} />
            ))}
      </div>
      <div className="backends-for-frontends-node backends-for-frontends-downstream">
        <strong>{text.downstream}</strong>
        <span className="muted">{text.downstreamHint}</span>
      </div>
      <p className="muted">{laneStatus(state, text, shared)}</p>
      <dl className="metrics">
        {scenario.metrics.map((label, index) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd className={config.scenario === "web-change" && index === 2 && metrics[index] > 0 ? "bad" : undefined}>{metrics[index]}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

export function BackendsForFrontendsDemo({ language, reducedMotion }: { language: Language; reducedMotion: boolean }) {
  const text = bffCopy[language];
  const { config, current, configure, controls } = useSimulation(bffModel, defaultBffConfig, 3000);
  const scenario = text.scenarios[config.scenario];
  const summary = [laneStatus(current, text, true), laneStatus(current, text, false)].join(" ");

  return (
    <div className="demo backends-for-frontends-demo">
      <Card className="panel backends-for-frontends-settings">
        <div className="field">
          <Label htmlFor="backends-for-frontends-scenario">{text.scenario}</Label>
          <NativeSelect id="backends-for-frontends-scenario" value={config.scenario} onChange={event => {
            const next = scenarios.find(value => value === event.currentTarget.value);
            if (next) configure({ scenario: next });
          }}>
            {scenarios.map(value => <NativeSelectOption key={value} value={value}>{text.scenarios[value].name}</NativeSelectOption>)}
          </NativeSelect>
        </div>
        <p>{scenario.description}</p>
        <p className="muted backends-for-frontends-legend">
          <span>{text.legend}:</span>
          {scenario.legend.map(([tone, label]) => <span key={tone}><span className={tone} aria-hidden="true">●</span> {label}</span>)}
        </p>
      </Card>
      <PlaybackControls {...controls} language={language} summary={summary} />
      <div className="comparison">
        <Lane shared state={current} config={config} text={text} reducedMotion={reducedMotion} />
        <Lane shared={false} state={current} config={config} text={text} reducedMotion={reducedMotion} />
      </div>
      <Card className="panel observation">
        <h3>{text.observation}</h3>
        <p>{observation(current, config, text)}</p>
      </Card>
    </div>
  );
}
