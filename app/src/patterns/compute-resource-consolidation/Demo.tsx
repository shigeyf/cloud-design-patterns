import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { SettingsForm } from "../../simulation/SettingsForm";
import type { NumberField } from "../../simulation/SettingsForm";
import { useSimulation } from "../../simulation/useSimulation";
import { consolidationCopy, observe } from "./copy";
import { Lane } from "./Lane";
import { consolidationModel, defaultConsolidationConfig, lastSpikeStep, placements, scenarios, spikeStart } from "./model";
import type { Scenario } from "./model";
import "./demo.css";

const fields = [
  { key: "tasks", min: 2, max: 6 },
  { key: "capacity", min: 50, max: 200 },
  { key: "spike", min: 10, max: 150 },
] as const satisfies readonly Omit<NumberField<"tasks" | "capacity" | "spike">, "label">[];

export function ComputeResourceConsolidationDemo({ language }: { language: Language; reducedMotion: boolean }) {
  const { config, current, configure, controls } = useSimulation(consolidationModel, defaultConsolidationConfig);
  const text = consolidationCopy[language];
  const observation = text.observations[observe(current, config)](current);
  const spiking = current.shared.tasks.flatMap((task, index) => task.spiking ? [text.task(index + 1)] : []);
  return (
    <div className="demo crc-demo">
      <Card className="panel crc-scenario">
        <p>{text.purpose}</p>
        <div className="field">
          <Label htmlFor="crc-scenario">{text.scenarioLabel}</Label>
          <NativeSelect id="crc-scenario" value={config.scenario}
            onChange={event => configure({ ...config, scenario: event.currentTarget.value as Scenario })}>
            {scenarios.map(scenario => (
              <NativeSelectOption key={scenario} value={scenario}>{text.scenarios[scenario][0]}</NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <p className="muted">{text.scenarios[config.scenario][1]}</p>
      </Card>
      <SettingsForm fields={fields.map(field => ({ ...field, label: text.fields[field.key] }))}
        applied={config} defaults={defaultConsolidationConfig} language={language}
        onApply={settings => configure({ ...settings, scenario: config.scenario })} />
      <PlaybackControls {...controls} language={language} summary={`${text.announce(current.step)} ${observation}`} />
      <Card className="panel traffic">
        <strong className={spiking.length > 0 ? "wait" : "good"}>
          {spiking.length > 0 ? text.spiking(spiking.join(", ")) : text.calm}
        </strong>
        <span className="muted">{text.schedule(spikeStart, lastSpikeStep(config))}</span>
      </Card>
      <div className="comparison">
        {placements.map(placement => (
          <Lane key={placement} placement={placement} lane={current[placement]} step={current.step} config={config} text={text} />
        ))}
      </div>
      <Card as="section" className="panel observation">
        <h3>{text.observation}</h3>
        <p>{observation}</p>
      </Card>
    </div>
  );
}
