import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ClaimDiagram } from "./ClaimDiagram";
import { claimCopy } from "./copy";
import { claimModel, defaultClaimSettings } from "./model";
import type { ClaimConfig, ClaimState } from "./model";

function advance(scenario: ClaimConfig["scenario"], steps: number): ClaimState {
  const config = { scenario, settings: defaultClaimSettings };
  let state = claimModel.initial(config);
  for (let i = 0; i < steps; i++) state = claimModel.advance(state, config);
  return state;
}
function render(state: ClaimState, claim: boolean, language: "en" | "ja" = "en") {
  return renderToStaticMarkup(<ClaimDiagram lane={claim ? state.claim : state.inline} claim={claim}
    step={state.step} size={state.size} limit={defaultClaimSettings.limit} text={claimCopy[language]} />);
}

describe("claim-check scene", () => {
  it("shows stored payload, reference, retrieval and deletion in the immediate path", () => {
    const scene = render(advance("mixed", 1), true);
    for (const event of ["write", "send", "retrieve", "retrieved"]) expect(scene).toContain(`data-event="${event}"`);
    expect(scene).toContain('data-blobs="0"');
    expect(scene).not.toContain('data-event="expired"');
  });
  it("shows rejection without a new dispatch while a previous delayed message can still be dispatched", () => {
    const scene = render(advance("slow", 4), false);
    expect(scene).toContain('data-event="reject"');
    expect(scene).toContain('data-event="dispatch"');
    expect(scene).not.toContain('data-event="send"');
  });
  it("shows expiry and pending storage independently of the new claim", () => {
    const scene = render(advance("slow", 4), true, "ja");
    for (const event of ["write", "send", "dispatch", "retrieve", "expired"]) expect(scene).toContain(`data-event="${event}"`);
    expect(scene).not.toContain('data-event="retrieved"');
    expect(scene).toContain("期限切れ");
    expect(scene).toContain('data-blobs="3"');
  });
  it("leaves an orphan after a crash without inventing a reference", () => {
    const scene = render(advance("crash", 3), true);
    expect(scene).toContain('data-event="write"');
    expect(scene).not.toContain('data-event="send"');
    expect(scene).not.toContain('data-event="retrieve"');
    expect(scene).toContain('data-orphans="1"');
  });
  it("resets to a useful static empty scene", () => {
    const scene = render(advance("mixed", 0), true);
    expect(scene).toContain("Blob Storage");
    expect(scene).toContain('data-blobs="0"');
    expect(scene).not.toContain('data-event=');
  });
});
