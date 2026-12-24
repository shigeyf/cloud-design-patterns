import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { useSimulation } from "../../simulation/useSimulation";
import { OutboxScene } from "./OutboxScene";
import { outboxCopy, type OutboxText } from "./copy";
import { defaultOutboxConfig, downstreamOrders, duplicateEffects, lostEvents, outboxModel, scripts } from "./model";
import type { Consumer, Lane, OutboxConfig, OutboxState, Scenario } from "./model";
import "./demo.css";

const scenarios = Object.keys(scripts) as Scenario[];
const consumers: readonly Consumer[] = ["plain", "idempotent"];

function chips(orders: readonly number[]) {
  const counts = new Map<number, number>();
  for (const order of orders) counts.set(order, (counts.get(order) ?? 0) + 1);
  return [...counts].map(([order, count]) => count > 1 ? `#${order}×${count}` : `#${order}`);
}

function Metrics({ lane, text }: { lane: Lane; text: OutboxText }) {
  return (
    <dl className="metrics">
      <div><dt>{text.inDatabase}</dt><dd>{lane.committed.length}</dd></div>
      <div><dt>{text.downstream}</dt><dd className="good">{downstreamOrders(lane)}</dd></div>
      <div><dt>{text.lost}</dt><dd className="bad">{lostEvents(lane)}</dd></div>
      <div><dt>{text.duplicates}</dt><dd className="wait">{duplicateEffects(lane)}</dd></div>
    </dl>
  );
}

function LaneCard({ title, hint, lane, text, children }: {
  title: string; hint: string; lane: Lane; text: OutboxText; children: ReactNode;
}) {
  return (
    <Card as="section" className="panel lane ot-lane" aria-label={title}>
      <h3>{title}</h3>
      <p className="muted">{hint}</p>
      {children}
      <Metrics lane={lane} text={text} />
    </Card>
  );
}

function DualLane({ state, config, text }: { state: OutboxState; config: OutboxConfig; text: OutboxText }) {
  const { last, dual } = state;
  const fault = last?.step.fault;
  return (
    <LaneCard title={text.dualTitle} hint={text.dualHint} lane={dual} text={text}>
      <OutboxScene state={state} outbox={false} />
      <ol className="ot-details">
        <li><strong>{text.app}</strong> · {text.appRole} {fault === "app-crash" && <b className="bad"> · {text.crashed}</b>}</li>
        <li><strong>{text.database}</strong> · {text.databaseRole}<br />{text.orders(chips(dual.committed))}</li>
        <li><strong>{text.broker}</strong> · {text.brokerRole} {fault === "broker-down" && <b className="bad"> · {text.unavailable}</b>}<br />{text.messages(chips(dual.broker))}</li>
        <li><strong>{text.consumerNode}</strong> · {text.consumerRole(config.consumer)}<br />{text.processed(chips(dual.processed))}</li>
      </ol>
      <ul className="ot-events">{text.dualLinks(last).map((label, index) => <li key={index}>{label}</li>)}</ul>
    </LaneCard>
  );
}

function OutboxLane({ state, config, text }: { state: OutboxState; config: OutboxConfig; text: OutboxText }) {
  const { last, outbox } = state;
  const fault = last?.step.fault;
  const relay = last?.outbox.relay ?? "idle";
  return (
    <LaneCard title={text.outboxTitle} hint={text.outboxHint} lane={outbox} text={text}>
      <OutboxScene state={state} outbox />
      <ol className="ot-details">
        <li><strong>{text.app}</strong> · {text.appRole} {fault === "app-crash" && <b className="bad"> · {text.crashed}</b>}</li>
        <li><strong>{text.database}</strong> · {text.databaseRole}
          <div className="ot-tx"><strong>{text.sameTransaction}</strong><br />{text.orders(chips(outbox.committed))}<br />{text.outboxRow(chips(outbox.pending))}</div>
        </li>
        <li><strong>{text.relay}</strong> · {text.relayRole} {relay === "unmarked" && <b className="bad"> · {text.crashed}</b>}</li>
        <li><strong>{text.broker}</strong> · {text.brokerRole} {fault === "broker-down" && <b className="bad"> · {text.unavailable}</b>}<br />{text.messages(chips(outbox.broker))}</li>
        <li><strong>{text.consumerNode}</strong> · {text.consumerRole(config.consumer)}<br />{text.processed(chips(outbox.processed))}</li>
      </ol>
      <ul className="ot-events">{text.outboxLinks(last, outbox.pending).map((label, index) => <li key={index}>{label}</li>)}</ul>
    </LaneCard>
  );
}

export function TransactionalOutboxDemo({ language }: { language: Language; reducedMotion: boolean }) {
  const text = outboxCopy[language];
  const { config, current, configure, controls } = useSimulation(outboxModel, defaultOutboxConfig, 2600);

  return (
    <div className="demo ot-demo">
      <Card className="panel ot-intro">
        <p className="ot-key-point">{text.keyPoint}</p>
        <div className="ot-selects">
          <div className="ot-select">
            <Label htmlFor="ot-scenario">{text.scenario}</Label>
            <NativeSelect id="ot-scenario" value={config.scenario} onChange={event => {
              const scenario = scenarios.find(value => value === event.currentTarget.value);
              if (scenario) configure({ ...config, scenario });
            }}>
              {scenarios.map(scenario => <NativeSelectOption key={scenario} value={scenario}>{text.scenarios[scenario][0]}</NativeSelectOption>)}
            </NativeSelect>
          </div>
          <div className="ot-select">
            <Label htmlFor="ot-consumer">{text.consumer}</Label>
            <NativeSelect id="ot-consumer" value={config.consumer} onChange={event => {
              const consumer = consumers.find(value => value === event.currentTarget.value);
              if (consumer) configure({ ...config, consumer });
            }}>
              {consumers.map(consumer => <NativeSelectOption key={consumer} value={consumer}>{text.consumers[consumer]}</NativeSelectOption>)}
            </NativeSelect>
          </div>
        </div>
        <p className="muted">{text.scenarios[config.scenario][1]}</p>
      </Card>
      <PlaybackControls {...controls} language={language} summary={text.summary(current)} />
      <p className="muted ot-legend">{text.trafficLegend}</p>
      <Card className="panel">
        <h3>{text.scriptTitle}</h3>
        <p className="muted">{text.scriptHelp}</p>
        <ol className="ot-script">
          {scripts[config.scenario].map((step, index) => (
            <li key={index} aria-current={index + 1 === current.step ? "step" : undefined}
              className={index < current.step ? "ot-done" : undefined}>
              <span>{index + 1}</span> {text.event(step)}
            </li>
          ))}
        </ol>
      </Card>
      <div className="comparison">
        <DualLane state={current} config={config} text={text} />
        <OutboxLane state={current} config={config} text={text} />
      </div>
      <Card className="panel observation">
        <h3>{text.observationTitle}</h3>
        <p>{text.observation(current, config)}</p>
      </Card>
    </div>
  );
}
