import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { SettingsForm } from "../../simulation/SettingsForm";
import type { NumberField } from "../../simulation/SettingsForm";
import { useSimulation } from "../../simulation/useSimulation";
import { geodeCopy, observe } from "./copy";
import { Lane } from "./Lane";
import { defaultGeodeConfig, faultStart, geodeModel, laneKinds, lastFaultStep, scenarios } from "./model";
import type { Scenario } from "./model";
import "./demo.css";

const fields = [
  { key: "geodes", min: 2, max: 4 },
  { key: "duration", min: 1, max: 5 },
  { key: "lag", min: 1, max: 3 },
] as const satisfies readonly Omit<NumberField<"geodes" | "duration" | "lag">, "label">[];

export function GeodeDemo({ language, reducedMotion }: { language: Language; reducedMotion: boolean }) {
  const { config, current, configure, controls } = useSimulation(geodeModel, defaultGeodeConfig);
  const text = geodeCopy[language];
  const observation = text.observations[observe(current, config)](current, config);
  const [scenarioName, scenarioDescription] = text.scenarios[config.scenario];
  return (
    <div className="demo geo-demo">
      <Card className="panel geo-scenario">
        <p>{text.purpose}</p>
        <div className="field">
          <Label htmlFor="geo-scenario">{text.scenarioLabel}</Label>
          <NativeSelect id="geo-scenario" value={config.scenario}
            onChange={event => configure({ ...config, scenario: event.currentTarget.value as Scenario })}>
            {scenarios.map(scenario => (
              <NativeSelectOption key={scenario} value={scenario}>{text.scenarios[scenario][0]}</NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <p className="muted">{scenarioDescription}</p>
      </Card>
      <SettingsForm fields={fields.map(field => ({ ...field, label: text.fields[field.key] }))}
        applied={config} defaults={defaultGeodeConfig} language={language}
        onApply={settings => configure({ ...settings, scenario: config.scenario })} />
      <PlaybackControls {...controls} language={language} summary={`${text.announce(current.step)} ${observation}`} />
      {config.scenario === "outage" && (
        <Card className="panel traffic">
          <strong className={current.faultActive ? "bad" : "good"}>
            {current.faultActive ? text.faultActive(scenarioName) : text.faultNone}
          </strong>
          <span className="muted">{text.schedule(faultStart, lastFaultStep(config))}</span>
        </Card>
      )}
      <div className="comparison">
        {laneKinds.map(kind => (
          <Lane key={kind} kind={kind} lane={current[kind]} step={current.step} config={config} text={text} reducedMotion={reducedMotion} />
        ))}
      </div>
      <Card as="section" className="panel observation">
        <h3>{text.observation}</h3>
        <p>{observation}</p>
      </Card>
    </div>
  );
}
