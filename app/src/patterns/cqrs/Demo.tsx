import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { RequestBatch, RequestDots } from "../../simulation/RequestBatch";
import { SettingsForm } from "../../simulation/SettingsForm";
import { useSimulation } from "../../simulation/useSimulation";
import { cqrsCopy, type CqrsText } from "./copy";
import { cqrsModel, defaultCqrsConfig, scripts, waitingCounts } from "./model";
import type { Lane, Scenario } from "./model";
import "./demo.css";

const scenarios = Object.keys(scripts) as Scenario[];
const fields = [{ key: "lag", min: 1, max: 4 }, { key: "capacity", min: 3, max: 6 }] as const;

function Node({ title, role, touched, children }: { title: string; role: string; touched?: boolean; children?: React.ReactNode }) {
  return (
    <div className={`cq-node${touched ? " cq-touched" : ""}`}>
      <strong>{title}</strong>
      <span>{role}</span>
      {children}
    </div>
  );
}

function Metrics({ lane, text }: { lane: Lane; text: CqrsText }) {
  const { metrics } = lane;
  return (
    <dl className="metrics">
      <div><dt>{text.peakWaiting}</dt><dd className={metrics.peakWaiting > 0 ? "bad" : "good"}>{metrics.peakWaiting}</dd></div>
      <div><dt>{text.longestQueryWait}</dt><dd className={metrics.readWait > 0 ? "bad" : "good"}>{metrics.readWait}</dd></div>
      <div><dt>{text.longestCommandWait}</dt><dd className={metrics.writeWait > 0 ? "bad" : "good"}>{metrics.writeWait}</dd></div>
      <div><dt>{text.staleAnswers}</dt><dd className={metrics.stale > 0 ? "bad" : "good"}>{metrics.stale}</dd></div>
      <div><dt>{text.mostBehind}</dt><dd className={metrics.behind > 0 ? "bad" : "good"}>{metrics.behind}</dd></div>
    </dl>
  );
}

function SingleFlow({ lane, step, text }: { lane: Lane; step: number; text: CqrsText }) {
  const { tick } = lane;
  const waiting = waitingCounts(lane);
  return (
    <div className="cq-flow" data-request-flow="baseline">
      <Node title={text.clients} role={text.clientsRole} />
      <RequestBatch key={step} batches={[{ count: tick.arrivedWrites, tone: "wait" }, { count: tick.arrivedReads, tone: "good" }]} />
      <small className="cq-call">{text.writeArriving(tick.arrivedWrites)} · {text.readArriving(tick.arrivedReads)}</small>
      <Node title={text.singleNode} role={text.singleRole} touched={tick.doneReads + tick.doneWrites > 0}>
        <ul>
          <li>{text.version(lane)}</li>
          <li className={waiting.commands + waiting.queries > 0 ? "bad" : "muted"}>{text.waiting(waiting.commands, waiting.queries)}</li>
        </ul>
      </Node>
    </div>
  );
}

function SplitFlow({ lane, step, lag, text }: { lane: Lane; step: number; lag: number; text: CqrsText }) {
  const { tick } = lane;
  const waiting = waitingCounts(lane);
  const behind = lane.committed - lane.visible;
  return (
    <div className="cq-flow" data-request-flow="primary">
      <Node title={text.clients} role={text.clientsRole} />
      <div className="cq-branches">
        <div className="cq-branch">
          <RequestBatch key={`write-${step}`} batches={[{ count: tick.arrivedWrites, tone: "wait" }]} />
          <small className="cq-call">{text.writeArriving(tick.arrivedWrites)}</small>
          <Node title={text.writeNode} role={text.writeRole} touched={tick.doneWrites > 0}>
            <ul>
              <li>{text.version(lane)}</li>
              <li className={waiting.commands > 0 ? "bad" : "muted"}>{text.waiting(waiting.commands, 0)}</li>
            </ul>
          </Node>
        </div>
        <div className="cq-branch">
          <RequestBatch key={`read-${step}`} batches={[{ count: tick.arrivedReads, tone: "good" }]} />
          <small className="cq-call">{text.readArriving(tick.arrivedReads)}</small>
          <Node title={text.readNode} role={text.readRole} touched={tick.doneReads > 0}>
            <ul>
              <li>{text.readVersion(lane)}{behind > 0 && <b className="bad"> · {text.behindBadge(behind)}</b>}</li>
              <li className={waiting.queries > 0 ? "bad" : "muted"}>{text.waiting(0, waiting.queries)}</li>
            </ul>
          </Node>
        </div>
      </div>
      <div className="cq-projection">
        <RequestDots batches={[{ count: lane.pending.length, tone: "wait" }]} />
        <span>{text.projection(lane, lag)}</span>
      </div>
    </div>
  );
}

function LaneCard({ title, hint, lane, step, text, children }: {
  title: string; hint: string; lane: Lane; step: number; text: CqrsText; children: React.ReactNode;
}) {
  const stale = lane.tick.staleReads > 0;
  const waiting = lane.queue.length + lane.readQueue.length > 0;
  return (
    <Card as="section" className="panel lane cq-lane" aria-label={title}>
      <h3>{title}</h3>
      <p className="muted">{hint}</p>
      {children}
      <p className={step === 0 ? "muted" : stale || waiting ? "bad" : "good"}>{step === 0 ? text.idle : text.result(lane)}</p>
      <Metrics lane={lane} text={text} />
    </Card>
  );
}

export function CqrsDemo({ language }: { language: Language; reducedMotion: boolean }) {
  const text = cqrsCopy[language];
  const { config, current, configure, controls } = useSimulation(cqrsModel, defaultCqrsConfig, 2200);

  return (
    <div className="demo cq-demo">
      <Card className="panel cq-intro">
        <p className="cq-key-point">{text.keyPoint}</p>
        <div className="cq-select">
          <Label htmlFor="cq-scenario">{text.scenario}</Label>
          <NativeSelect id="cq-scenario" value={config.scenario} onChange={event => {
            const scenario = scenarios.find(value => value === event.currentTarget.value);
            if (scenario) configure({ ...config, scenario });
          }}>
            {scenarios.map(scenario => <NativeSelectOption key={scenario} value={scenario}>{text.scenarios[scenario][0]}</NativeSelectOption>)}
          </NativeSelect>
        </div>
        <p className="muted">{text.scenarios[config.scenario][1]}</p>
      </Card>
      <SettingsForm fields={[{ ...fields[0], label: text.lag }, { ...fields[1], label: text.capacity }]}
        applied={config} defaults={defaultCqrsConfig} language={language}
        onApply={({ lag, capacity }) => configure({ ...config, lag, capacity })} />
      <PlaybackControls {...controls} language={language} summary={text.summary(current)} />
      <Card className="panel">
        <h3>{text.scriptTitle}</h3>
        <p className="muted">{text.scriptHelp(config.capacity, config.lag)}</p>
        <ol className="cq-script">
          {scripts[config.scenario].map((arrival, index) => (
            <li key={index} aria-current={index + 1 === current.step ? "step" : undefined}
              className={index < current.step ? "cq-done" : undefined}>
              <span>{index + 1}</span> {text.scriptItem(arrival)}
            </li>
          ))}
        </ol>
      </Card>
      <div className="comparison">
        <LaneCard title={text.single} hint={text.singleHint} lane={current.single} step={current.step} text={text}>
          <SingleFlow lane={current.single} step={current.step} text={text} />
        </LaneCard>
        <LaneCard title={text.split} hint={text.splitHint} lane={current.split} step={current.step} text={text}>
          <SplitFlow lane={current.split} step={current.step} lag={config.lag} text={text} />
        </LaneCard>
      </div>
      <Card className="panel observation">
        <h3>{text.observationTitle}</h3>
        <p>{text.observation(current, config.scenario)}</p>
      </Card>
    </div>
  );
}
