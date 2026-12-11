import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { RequestBatch } from "../../simulation/RequestBatch";
import { useSimulation } from "../../simulation/useSimulation";
import { offloadCopy } from "./copy";
import type { OffloadCopy } from "./copy";
import { defaultOffloadConfig, gapService, offloadModel, scenarios, serviceCounts } from "./model";
import type { OffloadConfig, OffloadState, RequestKind } from "./model";
import { laneStatus, metricValues, observation, serviceBadge } from "./status";
import "./demo.css";

const kinds = ["valid", "unauthenticated", "overLimit"] as const satisfies readonly RequestKind[];
const kindTone = { valid: "good", unauthenticated: "bad", overLimit: "wait" } as const;

function hopBatches(state: OffloadState, config: OffloadConfig, offloaded: boolean, hop: 1 | 2) {
  if (config.scenario === "certificate") {
    const working = offloaded ? state.step === 1 && hop === 1 : state.step > 0;
    return [{ count: Number(working), tone: "wait" as const }];
  }
  return kinds
    .filter(kind => !(offloaded && hop === 2 && kind !== "valid"))
    .map(kind => ({ count: state.requests.filter(request => request.kind === kind).length, tone: kindTone[kind] }));
}

function Concerns({ text, gap }: { text: OffloadCopy; gap?: boolean }) {
  const { tls, auth, limit } = text.concerns;
  return (
    <ul className="gateway-offloading-chips" role="list">
      <li>✓ {tls}</li>
      {gap ? <li className="bad">{text.missing}</li> : <li>✓ {auth}</li>}
      <li>✓ {limit}</li>
    </ul>
  );
}

function Lane({ offloaded, state, config, text }: {
  offloaded: boolean; state: OffloadState; config: OffloadConfig; text: OffloadCopy;
}) {
  const lane = offloaded ? state.offloaded : state.without;
  const scenario = text.scenarios[config.scenario];
  const metrics = metricValues(config, state, offloaded);
  const certificate = config.scenario === "certificate";
  const gatewayBadge = certificate
    ? lane.edgeCertificateUpdated ? text.gatewayStatus.newCertificate : text.gatewayStatus.oldCertificate
    : text.gatewayStatus.rejected(lane.edgeRejected);
  return (
    <Card as="section" className="panel lane gateway-offloading-lane" aria-label={offloaded ? text.offloaded : text.without}>
      <h3>{offloaded ? text.offloaded : text.without}</h3>
      <p className="muted">{offloaded ? text.offloadedHint : text.withoutHint}</p>
      <div className="gateway-offloading-node gateway-offloading-source" data-request-flow={offloaded ? "primary" : "baseline"}>
        {scenario.source}
      </div>
      <RequestBatch key={`in-${state.step}`} batches={hopBatches(state, config, offloaded, 1)} />
      {offloaded
        ? <div className="gateway-offloading-node gateway-offloading-gateway">
            <strong>{text.gateway}</strong>
            <span className="muted">{text.gatewayHint}</span>
            <Concerns text={text} />
            <span className={certificate && !lane.edgeCertificateUpdated ? "wait" : "good"}>
              {state.step > 0 || certificate ? gatewayBadge : "—"}
            </span>
          </div>
        : <div className="gateway-offloading-node gateway-offloading-none">{text.noGateway}</div>}
      <RequestBatch key={`out-${state.step}`} stage={1} batches={hopBatches(state, config, offloaded, 2)} />
      <ul className="gateway-offloading-services" role="list" aria-label={text.serviceList}>
        {lane.services.map((service, index) => {
          const badge = serviceBadge(service, config, offloaded, text);
          const touched = state.requests.some(request => request.service === index) || (certificate && state.step === index + 1);
          return (
            <li key={index} className="gateway-offloading-service" data-touched={touched || undefined}>
              <strong>{text.serviceNames[index]}</strong>
              {offloaded
                ? <ul className="gateway-offloading-chips" role="list"><li>{text.businessOnly}</li></ul>
                : <Concerns text={text} gap={config.scenario === "auth-gap" && index === gapService} />}
              <span className={badge.tone}>{badge.text}</span>
            </li>
          );
        })}
      </ul>
      <p className="muted">{laneStatus(state, config, offloaded, text)}</p>
      <dl className="metrics">
        {scenario.metrics.map((label, index) => (
          <div key={label}><dt>{label}</dt><dd className={metrics[index].value > 0 ? metrics[index].tone : undefined}>{metrics[index].value}</dd></div>
        ))}
      </dl>
    </Card>
  );
}

export function GatewayOffloadingDemo({ language }: { language: Language; reducedMotion: boolean }) {
  const text = offloadCopy[language];
  const { config, current, configure, controls } = useSimulation(offloadModel, defaultOffloadConfig);
  const scenario = text.scenarios[config.scenario];
  const summary = [laneStatus(current, config, false, text), laneStatus(current, config, true, text)].join(" ");

  return (
    <div className="demo gateway-offloading-demo">
      <Card className="panel gateway-offloading-settings">
        <div className="field-grid">
          <div className="field">
            <Label htmlFor="gateway-offloading-scenario">{text.scenario}</Label>
            <NativeSelect id="gateway-offloading-scenario" value={config.scenario} onChange={event => {
              const next = scenarios.find(value => value === event.currentTarget.value);
              if (next) configure({ ...config, scenario: next });
            }}>
              {scenarios.map(value => <NativeSelectOption key={value} value={value}>{text.scenarios[value].name}</NativeSelectOption>)}
            </NativeSelect>
          </div>
          <div className="field">
            <Label htmlFor="gateway-offloading-services">{text.services}</Label>
            <NativeSelect id="gateway-offloading-services" value={config.services} onChange={event => configure({ ...config, services: Number(event.currentTarget.value) })}>
              {serviceCounts.map(count => <NativeSelectOption key={count} value={count}>{text.serviceCount(count)}</NativeSelectOption>)}
            </NativeSelect>
          </div>
        </div>
        <p>{scenario.description}</p>
        <p className="muted gateway-offloading-legend">
          <span>{text.legend}:</span>
          {scenario.legend.map(([tone, label]) => <span key={tone}><span className={tone} aria-hidden="true">●</span> {label}</span>)}
        </p>
      </Card>
      <PlaybackControls {...controls} language={language} summary={summary} />
      <div className="comparison">
        <Lane offloaded={false} state={current} config={config} text={text} />
        <Lane offloaded state={current} config={config} text={text} />
      </div>
      <Card className="panel observation">
        <h3>{text.observation}</h3>
        <p>{observation(current, config, text)}</p>
      </Card>
    </div>
  );
}
