import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AclScene } from "./AclScene";
import { copy } from "./copy";
import { defaultAclConfig, evaluateLane } from "./model";

function frame(step: number, layered: boolean) {
  return renderToStaticMarkup(<AclScene layered={layered} step={step}
    outcome={evaluateLane(defaultAclConfig, step, layered)} text={copy.en} />);
}

describe("ACL scene", () => {
  it("translates the request and response only at the layer", () => {
    expect(frame(1, true)).toContain('data-segment="service-layer" data-format="domain"');
    expect(frame(1, true)).toContain('data-segment="layer-legacy" data-format="legacy"');
    expect(frame(2, true)).toContain('data-segment="legacy-layer" data-format="legacy"');
    expect(frame(2, true)).toContain('data-segment="layer-service" data-format="domain"');
    expect(frame(1, false)).toContain('data-segment="service-legacy" data-format="legacy"');
  });

  it("stops an unexpected response at the failed layer and resumes after the fix", () => {
    expect(frame(4, true)).toContain('data-segment="legacy-layer"');
    expect(frame(4, true)).not.toContain('data-segment="layer-service"');
    expect(frame(4, true)).toContain("Translation failed");
    expect(frame(4, false)).toContain('data-segment="legacy-service"');
    expect(frame(5, true)).toContain('data-segment="layer-service" data-format="domain"');
    expect(frame(5, true)).toContain("Mapping fixed");
    expect(frame(0, true)).not.toContain("anti-corruption-layer-packet");
    expect(frame(3, true)).not.toContain("anti-corruption-layer-packet");
  });
});
