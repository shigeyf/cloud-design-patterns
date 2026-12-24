import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { useSimulation } from "../../simulation/useSimulation";
import { copy } from "./copy";
import type { AmbassadorCopy } from "./copy";
import { AmbassadorLane } from "./Lane";
import { ambassadorModel, defaultAmbassadorConfig, retryLimits, verdict } from "./model";
import type { AmbassadorScenario, CallRecord, Run } from "./model";
import "./demo.css";

const scenarios: readonly AmbassadorScenario[] = ["healthy", "transient", "persistent"];
// Long enough for the slowest call (retry limit 3) to finish its dot animation.
const playbackInterval = 3600;

function observation(text: AmbassadorCopy, retryLimit: number, last?: CallRecord) {
  if (!last) return text.idle;
  const kind = verdict(last);
  if (kind === "clean") return text.verdicts.clean;
  return kind === "recovered" ? text.verdicts.recovered(last.ambassador.attempts.length) : text.verdicts.exhausted(retryLimit);
}

function summary(text: AmbassadorCopy, { call, direct, ambassador }: CallRecord) {
  const describe = (run: Run) => `${run.outcome === "success" ? text.succeeded : text.failed} (${run.attempts.at(-1)?.status})`;
  return text.announcement(call, describe(direct), text.announceGuarded(describe(ambassador), ambassador.attempts.length));
}

export function AmbassadorDemo({ language, reducedMotion }: { language: Language; reducedMotion: boolean }) {
  const text = copy[language];
  const { config, current, configure, controls } = useSimulation(ambassadorModel, defaultAmbassadorConfig, playbackInterval);
  const last = current.calls.at(-1);

  return (
    <div className="demo ambassador-demo">
      <h3>{text.title}</h3>
      <Card className="panel settings">
        <p>{text.purpose}</p>
        <div className="field-grid">
          <Label className="field">
            {text.scenarioLabel}
            <NativeSelect value={config.scenario} onChange={event => {
              const scenario = scenarios.find(value => value === event.currentTarget.value);
              if (scenario) configure({ ...config, scenario });
            }}>
              {scenarios.map(scenario => <NativeSelectOption key={scenario} value={scenario}>{text.scenarios[scenario][0]}</NativeSelectOption>)}
            </NativeSelect>
          </Label>
          <Label className="field">
            {text.limitLabel}
            <NativeSelect value={config.retryLimit} onChange={event => configure({ ...config, retryLimit: Number(event.currentTarget.value) })}>
              {retryLimits.map(limit => <NativeSelectOption key={limit} value={limit}>{limit}</NativeSelectOption>)}
            </NativeSelect>
          </Label>
        </div>
        <p className="muted">{text.scenarios[config.scenario][1]} {text.unitNote}</p>
      </Card>
      <PlaybackControls {...controls} language={language} summary={last ? summary(text, last) : text.idle} />
      <div className="comparison">
        <AmbassadorLane lane="direct" calls={current.calls} step={current.step} text={text} reducedMotion={reducedMotion} />
        <AmbassadorLane lane="ambassador" calls={current.calls} step={current.step} text={text} reducedMotion={reducedMotion} />
      </div>
      <Card as="section" className="panel observation">
        <h3>{text.observation}</h3>
        <p>{observation(text, config.retryLimit, last)}</p>
      </Card>
    </div>
  );
}
