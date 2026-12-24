import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { SettingsForm } from "../../simulation/SettingsForm";
import { useSimulation } from "../../simulation/useSimulation";
import { CqrsScene } from "./CqrsScene";
import { cqrsCopy, type CqrsText } from "./copy";
import { cqrsModel, defaultCqrsConfig, scripts } from "./model";
import type { Lane, Scenario } from "./model";
import "./demo.css";

const scenarios = Object.keys(scripts) as Scenario[];
const fields = [{ key: "lag", min: 1, max: 4 }, { key: "capacity", min: 3, max: 6 }] as const;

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

export function CqrsDemo({ language, reducedMotion }: { language: Language; reducedMotion: boolean }) {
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
          <CqrsScene lane={current.single} step={current.step} split={false} lag={config.lag} text={text} reducedMotion={reducedMotion} />
        </LaneCard>
        <LaneCard title={text.split} hint={text.splitHint} lane={current.split} step={current.step} text={text}>
          <CqrsScene lane={current.split} step={current.step} split lag={config.lag} text={text} reducedMotion={reducedMotion} />
        </LaneCard>
      </div>
      <Card className="panel observation">
        <h3>{text.observationTitle}</h3>
        <p>{text.observation(current, config.scenario)}</p>
      </Card>
    </div>
  );
}
