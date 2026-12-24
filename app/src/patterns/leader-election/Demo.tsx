import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { SettingsForm } from "../../simulation/SettingsForm";
import type { NumberField } from "../../simulation/SettingsForm";
import { useSimulation } from "../../simulation/useSimulation";
import { leaderCopy, observationContext, observe } from "./copy";
import { Lane } from "./Lane";
import { defaultLeaderConfig, faultStart, lastFaultStep, laneKinds, leaderModel, renewEvery, scenarios } from "./model";
import type { Scenario } from "./model";
import "./demo.css";

const fields = [
  { key: "lease", min: 3, max: 12 },
  { key: "outage", min: 1, max: 12 },
] as const satisfies readonly Omit<NumberField<"lease" | "outage">, "label">[];

export function LeaderElectionDemo({ language, reducedMotion }: { language: Language; reducedMotion: boolean }) {
  const { config, current, configure, controls } = useSimulation(leaderModel, defaultLeaderConfig);
  const text = leaderCopy[language];
  const observation = text.observations[observe(current)](observationContext(current, config));
  const [scenarioName, scenarioDescription] = text.scenarios[config.scenario];
  const faultActive = current.step >= faultStart && current.step <= lastFaultStep(config);
  return (
    <div className="demo le-demo">
      <Card className="panel le-scenario">
        <p>{text.purpose}</p>
        <div className="field">
          <Label htmlFor="le-scenario">{text.scenarioLabel}</Label>
          <NativeSelect id="le-scenario" value={config.scenario}
            onChange={event => configure({ ...config, scenario: event.currentTarget.value as Scenario })}>
            {scenarios.map(scenario => (
              <NativeSelectOption key={scenario} value={scenario}>{text.scenarios[scenario][0]}</NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <p className="muted">{scenarioDescription}</p>
        <p className="muted">{text.settingsNote(renewEvery(config.lease))}</p>
      </Card>
      <SettingsForm fields={fields.map(field => ({ ...field, label: text.fields[field.key] }))}
        applied={config} defaults={defaultLeaderConfig} language={language}
        onApply={settings => configure({ ...settings, scenario: config.scenario })} />
      <PlaybackControls {...controls} language={language} summary={`${text.announce(current.step)} ${observation}`} />
      <Card className="panel traffic">
        <strong className={faultActive ? "bad" : "good"}>
          {faultActive ? text.faultActive(scenarioName) : text.faultNone}
        </strong>
        <span className="muted">{text.schedule(faultStart, lastFaultStep(config))}</span>
      </Card>
      <div className="comparison">
        {laneKinds.map(kind => (
          <Lane key={kind} kind={kind} lane={current[kind]} lease={kind === "election" ? current.election.lease : undefined}
            step={current.step} config={config} text={text} reducedMotion={reducedMotion} />
        ))}
      </div>
      <Card as="section" className="panel observation">
        <h3>{text.observation}</h3>
        <p>{observation}</p>
      </Card>
    </div>
  );
}
