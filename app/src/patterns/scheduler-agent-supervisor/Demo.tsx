import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { SettingsForm } from "../../simulation/SettingsForm";
import type { NumberField } from "../../simulation/SettingsForm";
import { useSimulation } from "../../simulation/useSimulation";
import { observationContext, observe, supervisorCopy } from "./copy";
import { Lane } from "./Lane";
import { defaultSupervisorConfig, laneKinds, scenarios, supervisorModel } from "./model";
import type { Scenario } from "./model";
import "./demo.css";

const fields = [
  { key: "timeout", min: 1, max: 5 },
  { key: "retries", min: 0, max: 5 },
] as const satisfies readonly Omit<NumberField<"timeout" | "retries">, "label">[];

export function SchedulerAgentSupervisorDemo({ language }: { language: Language; reducedMotion: boolean }) {
  const { config, current, configure, controls } = useSimulation(supervisorModel, defaultSupervisorConfig, 2000);
  const text = supervisorCopy[language];
  const observation = text.observations[observe(current)](observationContext(current, config, text.steps));
  return (
    <div className="demo sas-demo">
      <Card className="panel sas-scenario">
        <p>{text.purpose}</p>
        <div className="field">
          <Label htmlFor="sas-scenario">{text.scenarioLabel}</Label>
          <NativeSelect id="sas-scenario" value={config.scenario}
            onChange={event => configure({ ...config, scenario: event.currentTarget.value as Scenario })}>
            {scenarios.map(scenario => (
              <NativeSelectOption key={scenario} value={scenario}>{text.scenarios[scenario][0]}</NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <p className="muted">{text.scenarios[config.scenario][1]}</p>
        <p className="muted">{text.settingsNote}</p>
      </Card>
      <SettingsForm fields={fields.map(field => ({ ...field, label: text.fields[field.key] }))}
        applied={config} defaults={defaultSupervisorConfig} language={language}
        onApply={settings => configure({ ...settings, scenario: config.scenario })} />
      <PlaybackControls {...controls} language={language} summary={`${text.announce(current.step)} ${observation}`} />
      <div className="comparison">
        {laneKinds.map(kind => (
          <Lane key={kind} kind={kind} lane={current[kind]} step={current.step} config={config} text={text} />
        ))}
      </div>
      <Card as="section" className="panel observation">
        <h3>{text.observation}</h3>
        <p>{observation}</p>
      </Card>
    </div>
  );
}
