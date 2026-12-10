import { describe, expect, it } from "vitest";
import { quarantineModel, replay, timeline } from "./model";
import type { QuarantineSettings } from "./model";

const finish = (settings: QuarantineSettings) => replay(settings, timeline(settings).length).at(-1)!;

describe("quarantine model", () => {
  it("isolates an infected artifact that is detected, while the direct path uses it", () => {
    const { with: quarantined, without: direct } = finish({ scenario: "mixed" });
    expect(direct).toMatchObject({ consumedClean: 2, consumedInfected: 1, isolated: 0 });
    expect(quarantined).toMatchObject({ consumedClean: 2, consumedInfected: 0, isolated: 1, places: ["trusted", "isolated", "trusted"] });
  });

  it("holds every artifact in quarantine until it is scanned, even when all are clean", () => {
    const settings: QuarantineSettings = { scenario: "clean" };
    const states = replay(settings, 6);
    expect(states[3].with).toMatchObject({ places: ["quarantine", "quarantine", "quarantine"], consumedClean: 0 });
    expect(states[3].without.consumedClean).toBe(3);
    expect(states[6].with.consumedClean).toBe(3);
  });

  it("lets an undetectable infection through, then pulls it back when the definitions are updated", () => {
    const settings: QuarantineSettings = { scenario: "late" };
    const states = replay(settings, 7);
    expect(states[6].with).toMatchObject({ consumedInfected: 1, isolated: 0, outcome: "promoted" });
    expect(states[7].with).toMatchObject({ outcome: "pulled", isolated: 1, touched: 1, places: ["trusted", "isolated", "trusted"] });
    expect(states[7].without).toMatchObject({ outcome: "idle", consumedInfected: 1, isolated: 0 });
  });

  it("is deterministic and completes at the last event", () => {
    const settings: QuarantineSettings = { scenario: "late" };
    const end = finish(settings);
    expect(end).toEqual(finish(settings));
    expect(quarantineModel.isComplete?.(end)).toBe(true);
    expect(quarantineModel.advance(end, settings)).toBe(end);
  });
});
