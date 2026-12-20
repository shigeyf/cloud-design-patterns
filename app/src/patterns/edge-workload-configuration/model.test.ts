import { describe, expect, it } from "vitest";
import { edgeModel, replay, timeline } from "./model";
import type { EdgeSettings } from "./model";

const finish = (settings: EdgeSettings) => replay(settings, timeline(settings).length).at(-1)!;

describe("edge workload configuration model", () => {
  it("keeps the edge workload running offline and syncs the new version after reconnecting", () => {
    const settings: EdgeSettings = { scenario: "update", outage: 3 };
    const { with: edge, without: cloudOnly } = finish(settings);
    expect(edge.missed).toBe(0);
    expect(edge.done).toBe(4);
    expect(edge.applied).toBe(2);
    expect(edge.reported).toBe(2);
    expect(cloudOnly.missed).toBe(2);
    expect(cloudOnly.done).toBe(2);
    expect(cloudOnly.applied).toBe(2);
  });

  it("serves the stale version while offline, until the sync", () => {
    const settings: EdgeSettings = { scenario: "update", outage: 2 };
    const states = replay(settings, 4);
    expect(states[4].with).toMatchObject({ cloud: 2, applied: 1, link: false });
  });

  it("restarts from the local copy when the device reboots offline", () => {
    const settings: EdgeSettings = { scenario: "reboot", outage: 4 };
    const afterReboot = replay(settings, 3)[3];
    expect(afterReboot.with).toMatchObject({ running: true, applied: 1, restarts: 1 });
    expect(afterReboot.without).toMatchObject({ running: false, applied: null, restarts: 1 });
    const end = finish(settings);
    expect(end.with.missed).toBe(0);
    expect(end.without.missed).toBe(3);
  });

  it("is deterministic and completes at the last event", () => {
    const settings: EdgeSettings = { scenario: "reboot", outage: 2 };
    const end = finish(settings);
    expect(end).toEqual(finish(settings));
    expect(edgeModel.isComplete?.(end)).toBe(true);
    expect(edgeModel.advance(end, settings)).toBe(end);
  });
});
