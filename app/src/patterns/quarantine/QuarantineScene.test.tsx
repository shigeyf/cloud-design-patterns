import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { copy } from "./copy";
import { replay, type Scenario } from "./model";
import { QuarantineScene } from "./QuarantineScene";

function scene(scenario: Scenario, step: number, protectedLane: boolean) {
  const state = replay({ scenario }, step)[step];
  return renderToStaticMarkup(<QuarantineScene lane={protectedLane ? state.with : state.without}
    event={state.last} step={step} protectedLane={protectedLane} text={copy.en} />);
}

describe("quarantine scene", () => {
  it("sends each arrival to the direct store or the quarantine area", () => {
    expect(scene("mixed", 1, false)).toContain('data-transfer="direct"');
    expect(scene("mixed", 1, true)).toContain('data-transfer="arrival"');
    expect(scene("mixed", 0, true)).not.toContain("data-transfer=");
  });

  it("routes scan results to the trusted or isolated store without inventing baseline transfers", () => {
    expect(scene("mixed", 4, true)).toContain('data-transfer="promote"');
    expect(scene("mixed", 5, true)).toContain('data-transfer="isolate"');
    expect(scene("mixed", 5, false)).not.toContain("data-transfer=");
  });

  it("shows a later pullback only in the protected lane", () => {
    expect(scene("late", 7, true)).toContain('data-transfer="pull"');
    expect(scene("late", 7, false)).not.toContain("data-transfer=");
  });
});
