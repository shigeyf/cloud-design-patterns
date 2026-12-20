import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Language } from "../../app/language";
import { PlaybackControls } from "../../simulation/PlaybackControls";
import { useSimulation } from "../../simulation/useSimulation";
import { copy } from "./copy";
import { SidecarLane } from "./Lane";
import { defaultSidecarConfig, sidecarModel } from "./model";
import type { SidecarScenario } from "./model";
import "./demo.css";

const scenarios: readonly SidecarScenario[] = ["adopt", "failure", "upgrade"];

export function SidecarDemo({ language }: { language: Language; reducedMotion: boolean }) {
  const text = copy[language];
  const { config, current, configure, controls } = useSimulation(sidecarModel, defaultSidecarConfig, 2200);
  const { scenario } = config;
  const observation = text.observations[scenario][current.step];

  return (
    <div className="demo sidecar-demo">
      <h3>{text.title}</h3>
      <Card className="panel settings">
        <p>{text.purpose}</p>
        <div className="field-grid">
          <Label className="field">
            {text.scenarioLabel}
            <NativeSelect value={scenario} onChange={event => {
              const next = scenarios.find(value => value === event.currentTarget.value);
              if (next) configure({ scenario: next });
            }}>
              {scenarios.map(value => <NativeSelectOption key={value} value={value}>{text.scenarios[value][0]}</NativeSelectOption>)}
            </NativeSelect>
          </Label>
        </div>
        <p className="muted">{text.scenarios[scenario][1]} {text.unitNote}</p>
      </Card>
      <PlaybackControls {...controls} language={language} summary={observation} />
      <div className="comparison">
        <SidecarLane lane="library" scenario={scenario} step={current.step} text={text} />
        <SidecarLane lane="sidecar" scenario={scenario} step={current.step} text={text} />
      </div>
      <Card as="section" className="panel observation">
        <h3>{text.observation}</h3>
        <p>{observation}</p>
      </Card>
    </div>
  );
}
