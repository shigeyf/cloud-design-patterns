import { describe, expect, it } from "vitest";
import { replay, timeline, valetModel } from "./model";
import type { ValetSettings } from "./model";

const finish = (settings: ValetSettings) => replay(settings, timeline(settings).length).at(-1)!;

describe("valet key model", () => {
  it("keeps the file data away from the app when the client uploads with a key", () => {
    const { with: valet, without: relay } = finish({ scenario: "normal", size: 100 });
    expect(valet).toMatchObject({ appData: 0, uploaded: 1, denied: 0 });
    expect(relay).toMatchObject({ appData: 100, uploaded: 1, denied: 0 });
  });

  it("rejects an upload with an expired key until the client gets a new one", () => {
    const states = replay({ scenario: "expired", size: 10 }, 5);
    expect(states[3].with).toMatchObject({ key: "expired" });
    expect(states[4].with).toMatchObject({ outcome: "denied", denied: 1, uploaded: 0 });
    expect(states[5].with).toMatchObject({ outcome: "ok", key: "valid", uploaded: 1, appData: 0 });
    expect(states[5].without).toMatchObject({ uploaded: 1, denied: 0, appData: 10 });
  });

  it("denies anything beyond the scope the key grants", () => {
    const { with: valet } = finish({ scenario: "overreach", size: 1 });
    expect(valet).toMatchObject({ uploaded: 1, denied: 2 });
  });

  it("is deterministic and completes at the last event", () => {
    const settings: ValetSettings = { scenario: "expired", size: 1 };
    const end = finish(settings);
    expect(end).toEqual(finish(settings));
    expect(valetModel.isComplete?.(end)).toBe(true);
    expect(valetModel.advance(end, settings)).toBe(end);
  });
});
