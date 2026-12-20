import { describe, expect, it } from "vitest";
import {
  aclModel, affectedFeatures, defaultAclConfig, evaluateLane, payloadsFor, phaseAt,
  type AclConfig, type AclState,
} from "./model";

const run = (config: AclConfig, steps: number) =>
  Array.from({ length: steps }).reduce<AclState>(state => aclModel.advance(state, config), aclModel.initial(config));

describe("anti-corruption layer model", () => {
  it("runs five steps when the legacy side changes and stops after three otherwise", () => {
    expect(aclModel.initial(defaultAclConfig)).toEqual({ step: 0, lastStep: 5 });
    expect(aclModel.isComplete?.(run(defaultAclConfig, 4))).toBe(false);
    expect(run(defaultAclConfig, 9)).toEqual({ step: 5, lastStep: 5 });
    const stable = { ...defaultAclConfig, change: "stable" } as const;
    expect(run(stable, 9)).toEqual({ step: 3, lastStep: 3 });
    expect(aclModel.isComplete?.(run(stable, 3))).toBe(true);
    expect(phaseAt(0)).toBe("ready");
    expect(phaseAt(3)).toBe("use");
    expect(phaseAt(5)).toBe("fix");
  });

  it("is deterministic and restarts from step 0", () => {
    expect(run(defaultAclConfig, 3)).toEqual(run(defaultAclConfig, 3));
    expect(aclModel.initial(defaultAclConfig)).toEqual(aclModel.initial(defaultAclConfig));
  });

  it("counts only the features that read the changed legacy field", () => {
    expect(affectedFeatures({ change: "renamed", features: 4 }).map(item => item.id)).toEqual(["orders", "invoice"]);
    expect(affectedFeatures({ change: "status-added", features: 4 }).map(item => item.id)).toEqual(["orders", "shipping"]);
    expect(affectedFeatures({ change: "status-added", features: 1 }).map(item => item.id)).toEqual(["orders"]);
    expect(affectedFeatures({ change: "stable", features: 4 })).toEqual([]);
  });

  it("absorbs a renamed field in the mapper alone with the layer", () => {
    const config: AclConfig = { change: "renamed", features: 4 };
    const without = evaluateLane(config, 4, false);
    const layered = evaluateLane(config, 4, true);
    expect(without).toMatchObject({ spots: 4, broken: 2, boundary: null });
    expect(without.features.map(item => item.state)).toEqual(["broken", "broken", "working", "working"]);
    expect(layered).toMatchObject({ spots: 1, broken: 0, boundary: "failed" });
    expect(layered.features.map(item => item.state)).toEqual(["shielded", "shielded", "working", "working"]);

    expect(evaluateLane(config, 5, false)).toMatchObject({ broken: 0, edited: 2 });
    expect(evaluateLane(config, 5, true)).toMatchObject({ broken: 0, edited: 1, boundary: "updated" });
  });

  it("shows no breakage before the change or when nothing changes", () => {
    for (const layered of [false, true]) {
      expect(evaluateLane(defaultAclConfig, 3, layered)).toMatchObject({ broken: 0, edited: 0 });
      expect(evaluateLane(defaultAclConfig, 3, layered).features.every(item => item.state === "working")).toBe(true);
      expect(evaluateLane({ ...defaultAclConfig, change: "stable" }, 3, layered)).toMatchObject({ broken: 0, edited: 0 });
    }
    expect(evaluateLane(defaultAclConfig, 1, true).features.every(item => item.state === "waiting")).toBe(true);
    expect(evaluateLane(defaultAclConfig, 1, true).boundary).toBe("translating");
  });

  it("translates the request and response only when the layer exists", () => {
    const [domain, legacy] = payloadsFor(defaultAclConfig, 1, true);
    expect(domain).toMatchObject({ kind: "domainRequest", fields: [{ name: "orderId", value: "1042" }] });
    expect(legacy).toMatchObject({ kind: "legacyRequest", fields: [{ name: "ORD_NO", value: "0001042" }] });
    expect(payloadsFor(defaultAclConfig, 1, false).map(item => item.kind)).toEqual(["legacyRequest"]);

    const [received, delivered] = payloadsFor(defaultAclConfig, 2, true);
    expect(received.fields.map(item => item.name)).toEqual(["CUST_NM", "ORD_ST", "AMT", "ORD_DT"]);
    expect(delivered.fields.map(item => item.name)).toEqual(["customerName", "status", "total", "orderedOn"]);
    expect(payloadsFor(defaultAclConfig, 2, false).map(item => item.kind)).toEqual(["legacyResponse"]);
  });

  it("keeps the domain record shape when legacy changes", () => {
    const before = payloadsFor(defaultAclConfig, 3, true)[0].fields.map(item => item.name);
    const [legacy, domain] = payloadsFor(defaultAclConfig, 5, true);
    expect(legacy.fields[0]).toMatchObject({ name: "CUSTOMER_NAME", changed: true });
    expect(domain.fields.map(item => item.name)).toEqual(before);
    expect(payloadsFor(defaultAclConfig, 4, true)[1].kind).toBe("rejected");

    const status = payloadsFor({ change: "status-added", features: 4 }, 5, true);
    expect(status[0].fields[1]).toMatchObject({ name: "ORD_ST", value: "07", changed: true });
    expect(status[1].fields[1]).toMatchObject({ name: "status", value: "processing" });
  });
});
