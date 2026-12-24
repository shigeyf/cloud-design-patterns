import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { messagingBridgeCopy } from "./copy";
import { BridgeDiagram, DirectDiagram } from "./diagrams";
import { defaultBridgeSettings, messagingBridgeModel } from "./model";
import type { BridgeConfig, BridgeScenario } from "./model";

function stateAt(scenario: BridgeScenario, step: number) {
  const config: BridgeConfig = { scenario, settings: defaultBridgeSettings };
  let state = messagingBridgeModel.initial(config);
  for (let i = 0; i < step; i++) state = messagingBridgeModel.advance(state, config);
  return { state, config };
}

function bridgeAt(scenario: BridgeScenario, step: number, animate = true, language: "en" | "ja" = "en") {
  const { state, config } = stateAt(scenario, step);
  return renderToStaticMarkup(<BridgeDiagram lane={state.bridge} step={step} config={config} animate={animate} text={messagingBridgeCopy[language]} />);
}

describe("messaging bridge scenes", () => {
  it("shows XML rejection in the direct lane and conversion only in the bridge lane", () => {
    const { state, config } = stateAt("normal", 2);
    const direct = renderToStaticMarkup(<DirectDiagram lane={state.direct} step={2} config={config} animate text={messagingBridgeCopy.en} />);
    const bridge = bridgeAt("normal", 2);
    expect(direct).toContain("bridge-stop");
    expect(direct).toContain("bridge-packet-bad");
    expect(direct).not.toContain("bridge-converter");
    expect(bridge).toContain("XML → JSON");
    expect(bridge).toContain("bridge-packet-good");
    expect(bridge).toContain("M 355 105 L 446 105 L 595 105");
  });

  it("shows malformed messages on the DLQ branch and keeps its count without animation", () => {
    const animated = bridgeAt("malformed", 5);
    const still = bridgeAt("malformed", 5, false, "ja");
    expect(animated).toContain("bridge-packet-bad");
    expect(animated).toContain("M 355 105 L 390 140 L 333 202");
    expect(still).toContain("ブリッジの DLQ</strong> · 1");
    expect(still).not.toContain("bridge-packet-bad");
  });

  it("shows the outage and restart without falsely forwarding while stopped, then redelivery", () => {
    const outage = bridgeAt("outage", 3);
    expect(outage).toContain('data-kind="server" data-state="bad"');
    expect(outage).toContain("bridge-packet-wait");
    expect(outage).not.toContain("M 355 105 L 446 105 L 595 105");
    const stopped = bridgeAt("crash", 5, false);
    expect(stopped).toContain('bridge-converter" data-state="bad"');
    expect(stopped).toContain("Restarting");
    const recovery = bridgeAt("crash", 8);
    expect(recovery).toContain("bridge-packet-wait");
    expect(recovery).toContain("M 355 105 L 446 105 L 595 105");
  });
});
