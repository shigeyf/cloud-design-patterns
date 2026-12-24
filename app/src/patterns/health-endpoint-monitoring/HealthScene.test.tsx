import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { healthCopy } from "./copy";
import { HealthScene } from "./HealthScene";
import { defaultHealthConfig, healthModel } from "./model";
import type { HealthConfig, ProbeKind } from "./model";

function scene(kind: ProbeKind, steps: number, config: HealthConfig = defaultHealthConfig) {
  let state = healthModel.initial(config);
  for (let i = 0; i < steps; i++) state = healthModel.advance(state, config);
  return renderToStaticMarkup(<HealthScene kind={kind} lane={state[kind]} step={state.step} config={config} text={healthCopy.en} />);
}

const count = (html: string, value: string) => html.split(value).length - 1;

describe("health scene", () => {
  it("shows an unchecked static starting state without inventing probe traffic", () => {
    const html = scene("deep", 0);
    expect(html).toContain("Not checked");
    expect(html).not.toContain('data-packet=');
  });

  it("keeps probing an excluded instance while only showing traffic actually routed this interval", () => {
    const exclusion = scene("deep", 3);
    expect(exclusion).toContain('data-rotation="out"');
    expect(count(exclusion, 'data-packet="traffic"')).toBe(3);
    const following = scene("deep", 4);
    expect(count(following, 'data-packet="traffic"')).toBe(2);
    expect(count(following, 'data-packet="probe"')).toBe(2);
    expect(following).toContain('data-outcome="503"');
    expect(scene("ping", 4)).not.toContain('data-outcome="503"');
  });

  it("does not draw a response for a timed-out probe and restores it on recovery", () => {
    const config: HealthConfig = { ...defaultHealthConfig, scenario: "crash" };
    const crashed = scene("deep", 3, config);
    expect(count(crashed, 'data-packet="probe"')).toBe(2);
    expect(count(crashed, 'data-packet="response"')).toBe(1);
    expect(crashed).toContain("no response");
    const recovered = scene("deep", 8, config);
    expect(count(recovered, 'data-packet="response"')).toBe(2);
    expect(recovered).not.toContain('data-rotation="out"');
  });
});
