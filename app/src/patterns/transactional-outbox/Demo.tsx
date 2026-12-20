import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { RequestBatch } from "../../simulation/RequestBatch";
import { useSimulation } from "../../simulation/useSimulation";
import { outboxCopy, type OutboxText } from "./copy";
import { defaultOutboxConfig, downstreamOrders, duplicateEffects, lostEvents, outboxModel, scripts } from "./model";
import type { Consumer, Lane, OutboxConfig, OutboxState, Scenario } from "./model";
import "./demo.css";

const scenarios = Object.keys(scripts) as Scenario[];
const consumers: readonly Consumer[] = ["plain", "idempotent"];

type Tone = "good" | "bad" | "wait";
type Dots = { count: number; tone: Tone };

function chips(orders: readonly number[]) {
  const counts = new Map<number, number>();
  for (const order of orders) counts.set(order, (counts.get(order) ?? 0) + 1);
  return [...counts].map(([order, count]) => count > 1 ? `#${order}×${count}` : `#${order}`);
}

function Node({ name, role, state = "", badge, children }: {
  name: string; role: string; state?: "touched" | "bad" | ""; badge?: string; children?: ReactNode;
}) {
  return (
    <div className={`ot-node${state ? ` ot-${state}` : ""}`}>
      <strong>{name}</strong>
      <span>{role}</span>
      {children}
      {badge && <em className="ot-badge">▲ {badge}</em>}
    </div>
  );
}

function Link({ label, batches, stage, failed = false, step, id }: {
  label: string; batches: readonly Dots[]; stage: 0 | 1 | 2; failed?: boolean; step: number; id: string;
}) {
  return (
    <div className="ot-link">
      <RequestBatch key={`${id}-${step}`} stage={stage} batches={batches} />
      <small className={failed ? "bad" : undefined}>{label}</small>
    </div>
  );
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
      <div className="ot-flow">{children}</div>
      <Metrics lane={lane} text={text} />
    </Card>
  );
}

function DualLane({ state, config, text }: { state: OutboxState; config: OutboxConfig; text: OutboxText }) {
  const { step, last, dual } = state;
  const fault = last?.step.fault;
  const sent = last?.dual === "sent";
  const [toDatabase, publish, deliver] = text.dualLinks(last);
  return (
    <LaneCard title={text.dualTitle} hint={text.dualHint} lane={dual} text={text}>
      <Node name={text.app} role={text.appRole} state={fault === "app-crash" ? "bad" : ""} badge={fault === "app-crash" ? text.crashed : undefined} />
      <Link id="d1" step={step} stage={0} label={toDatabase} batches={[{ count: last?.step.order == null ? 0 : 1, tone: "good" }]} />
      <Node name={text.database} role={text.databaseRole} state={last?.step.order == null ? "" : "touched"}>
        <ul><li>{text.orders(chips(dual.committed))}</li></ul>
      </Node>
      <Link id="d2" step={step} stage={1} label={publish} failed={last?.dual === "crashed" || last?.dual === "failed"}
        batches={[{ count: sent || last?.dual === "failed" ? 1 : 0, tone: sent ? "good" : "bad" }]} />
      <Node name={text.broker} role={text.brokerRole} state={fault === "broker-down" ? "bad" : sent ? "touched" : ""}
        badge={fault === "broker-down" ? text.unavailable : undefined}>
        <ul><li>{text.messages(chips(dual.broker))}</li></ul>
      </Node>
      <Link id="d3" step={step} stage={2} label={deliver} batches={[{ count: sent ? 1 : 0, tone: "good" }]} />
      <Node name={text.consumerNode} role={text.consumerRole(config.consumer)} state={sent ? "touched" : ""}>
        <ul><li>{text.processed(chips(dual.processed))}</li></ul>
      </Node>
    </LaneCard>
  );
}

function OutboxLane({ state, config, text }: { state: OutboxState; config: OutboxConfig; text: OutboxText }) {
  const { step, last, outbox } = state;
  const fault = last?.step.fault;
  const relay = last?.outbox.relay ?? "idle";
  const sent = last?.outbox.sent ?? [];
  const redelivered = last?.outbox.redelivered.length ?? 0;
  const [toDatabase, read, publish, deliver] = text.outboxLinks(last, outbox.pending);
  const arrivals: Dots[] = [
    { count: sent.length - redelivered, tone: "good" },
    { count: redelivered, tone: "wait" },
  ];
  const readCount = relay === "blocked" ? outbox.pending.length : sent.length;
  return (
    <LaneCard title={text.outboxTitle} hint={text.outboxHint} lane={outbox} text={text}>
      <Node name={text.app} role={text.appRole} state={fault === "app-crash" ? "bad" : ""} badge={fault === "app-crash" ? text.crashed : undefined} />
      <Link id="o1" step={step} stage={0} label={toDatabase} batches={[{ count: last?.step.order == null ? 0 : 1, tone: "good" }]} />
      <Node name={text.database} role={text.databaseRole} state={last?.step.order == null ? "" : "touched"}>
        <ul className="ot-tx" aria-label={text.sameTransaction}>
          <li>{text.orders(chips(outbox.committed))}</li>
          <li>{text.outboxRow(chips(outbox.pending))}</li>
        </ul>
        <small className="ot-tx-label">{text.sameTransaction}</small>
      </Node>
      <Link id="o2" step={step} stage={1} label={read} batches={[{ count: readCount, tone: "wait" }]} />
      <Node name={text.relay} role={text.relayRole} state={fault === "relay-crash" && relay === "unmarked" ? "bad" : relay === "idle" ? "" : "touched"}
        badge={fault === "relay-crash" && relay === "unmarked" ? text.crashed : undefined} />
      <Link id="o3" step={step} stage={2} label={publish} failed={relay === "blocked" || relay === "unmarked"}
        batches={relay === "blocked" ? [{ count: outbox.pending.length, tone: "bad" }] : arrivals} />
      <Node name={text.broker} role={text.brokerRole} state={fault === "broker-down" ? "bad" : sent.length > 0 ? "touched" : ""}
        badge={fault === "broker-down" ? text.unavailable : undefined}>
        <ul><li>{text.messages(chips(outbox.broker))}</li></ul>
      </Node>
      <Link id="o4" step={step} stage={2} label={deliver} batches={arrivals} />
      <Node name={text.consumerNode} role={text.consumerRole(config.consumer)} state={sent.length > 0 ? "touched" : ""}>
        <ul><li>{text.processed(chips(outbox.processed))}</li></ul>
      </Node>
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
