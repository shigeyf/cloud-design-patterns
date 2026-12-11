import { describe, expect, it } from "vitest";
import { gatekeeperModel, handle, replay, timeline } from "./model";
import type { GatekeeperSettings } from "./model";

const finish = (settings: GatekeeperSettings) => replay(settings, timeline(settings).length).at(-1)!;

describe("gatekeeper model", () => {
  it("rejects detected attacks at the front door while the unprotected backend receives all of them", () => {
    const { with: gated, without: open } = finish({ scenario: "mixed", backend: "private" });
    expect(gated).toMatchObject({ reached: 2, harmful: 0, stopped: 3 });
    expect(open).toMatchObject({ reached: 5, harmful: 3, stopped: 0 });
  });

  it("blocks direct calls only when the backend is private", () => {
    const direct = { kind: "injection", route: "direct" } as const;
    expect(handle(direct, true, "private")).toBe("blocked");
    expect(handle(direct, true, "public")).toBe("exposed");
    expect(finish({ scenario: "direct", backend: "private" }).with.harmful).toBe(0);
    expect(finish({ scenario: "direct", backend: "public" }).with.harmful).toBe(2);
  });

  it("lets an attack the rules do not know pass, so the backend still has to validate", () => {
    expect(finish({ scenario: "novel", backend: "private" }).with).toMatchObject({ harmful: 1, stopped: 1 });
  });

  it("is deterministic and completes at the last request", () => {
    const settings: GatekeeperSettings = { scenario: "direct", backend: "public" };
    const end = finish(settings);
    expect(end).toEqual(finish(settings));
    expect(gatekeeperModel.isComplete?.(end)).toBe(true);
    expect(gatekeeperModel.advance(end, settings)).toBe(end);
  });
});
