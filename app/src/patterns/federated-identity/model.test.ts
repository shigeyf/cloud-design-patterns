import { describe, expect, it } from "vitest";
import { federatedModel, replay, timeline } from "./model";
import type { FederatedSettings } from "./model";

const finish = (settings: FederatedSettings) => replay(settings, timeline(settings).length).at(-1)!;

describe("federated identity model", () => {
  it("signs in once with the identity provider and silently on the other apps", () => {
    const { with: federated, without: local } = finish({ scenario: "sso", apps: 3 });
    expect(federated.signIns).toBe(1);
    expect(local.signIns).toBe(3);
    expect(federated.sessions).toEqual(["active", "active", "active"]);
  });

  it("offboards at the identity provider once, while the per-app accounts can miss one", () => {
    const settings: FederatedSettings = { scenario: "offboard", apps: 3 };
    const afterLeave = replay(settings, 4)[4];
    expect(afterLeave.with).toMatchObject({ disabled: 1, needed: 1, reach: 3 });
    expect(afterLeave.without).toMatchObject({ disabled: 2, needed: 3, reach: 1 });
  });

  it("lets an issued token work until it expires, while a forgotten account keeps working", () => {
    const settings: FederatedSettings = { scenario: "offboard", apps: 2 };
    const states = replay(settings, timeline(settings).length);
    expect(states[3].with.outcome).toBe("disabled");
    expect(states[4]).toMatchObject({ with: { outcome: "allowed" }, without: { outcome: "denied" } });
    const end = states[6];
    expect(end.with).toMatchObject({ outcome: "denied", reach: 0 });
    expect(end.without).toMatchObject({ outcome: "allowed", reach: 1 });
  });

  it("is deterministic and completes at the last event", () => {
    const settings: FederatedSettings = { scenario: "offboard", apps: 2 };
    const end = finish(settings);
    expect(end).toEqual(finish(settings));
    expect(federatedModel.isComplete?.(end)).toBe(true);
    expect(federatedModel.advance(end, settings)).toBe(end);
  });
});
