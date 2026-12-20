import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { SettingsForm } from "../../simulation/SettingsForm";
import type { NumberField } from "../../simulation/SettingsForm";
import { useSimulation } from "../../simulation/useSimulation";
import { hostingCopy, observe } from "./copy";
import { Lane } from "./Lane";
import { defaultHostingConfig, deployStep, hostingModel, paths, scenarios, split } from "./model";
import type { Scenario } from "./model";
import "./demo.css";

const fields = [
  { key: "share", min: 10, max: 90 },
  { key: "ttl", min: 1, max: 8 },
  { key: "traffic", min: 10, max: 40 },
] as const satisfies readonly Omit<NumberField<"share" | "ttl" | "traffic">, "label">[];

export function StaticContentHostingDemo({ language }: { language: Language; reducedMotion: boolean }) {
  const { config, current, configure, controls } = useSimulation(hostingModel, defaultHostingConfig);
  const text = hostingCopy[language];
  const observation = text.observations[observe(current, config)](current, config);
  const { staticRequests, dynamicRequests } = split(config);
  const outdated = current.originVersion !== (current.offloaded.cache?.version ?? current.originVersion);
  return (
    <div className="demo sch-demo">
      <Card className="panel sch-scenario">
        <p>{text.purpose}</p>
        <div className="field">
          <Label htmlFor="sch-scenario">{text.scenarioLabel}</Label>
          <NativeSelect id="sch-scenario" value={config.scenario}
            onChange={event => configure({ ...config, scenario: event.currentTarget.value as Scenario })}>
            {scenarios.map(scenario => (
              <NativeSelectOption key={scenario} value={scenario}>{text.scenarios[scenario][0]}</NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <p className="muted">{text.scenarios[config.scenario][1]}</p>
      </Card>
      <SettingsForm fields={fields.map(field => ({ ...field, label: text.fields[field.key] }))}
        applied={config} defaults={defaultHostingConfig} language={language}
        onApply={settings => configure({ ...settings, scenario: config.scenario })} />
      <PlaybackControls {...controls} language={language} summary={`${text.announce(current.step)} ${observation}`} />
      <Card className="panel traffic">
        <strong className={outdated ? "wait" : "good"}>
          {text.origin(current.originVersion, config.scenario === "steady" ? null : deployStep)}
        </strong>
        <span className="muted">{text.mix(staticRequests, dynamicRequests)}</span>
      </Card>
      <div className="comparison">
        {paths.map(path => <Lane key={path} path={path} state={current} config={config} text={text} />)}
      </div>
      <Card as="section" className="panel observation">
        <h3>{text.observation}</h3>
        <p>{observation}</p>
      </Card>
    </div>
  );
}
