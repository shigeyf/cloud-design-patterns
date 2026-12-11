import { describe, expect, it } from "vitest";
import { defaultStampsConfig, endStep, faultStart, initialTenants, isDeployed, lastFaultStep, maxStamps, scenarios, stampsModel } from "./model";
import type { StampsConfig, StampsState } from "./model";

function run(config: StampsConfig, steps: number) {
  const states = [stampsModel.initial(config)];
  for (let index = 0; index < steps; index++) states.push(stampsModel.advance(states[index], config));
  return states;
}

const tenantsPerStamp = (state: StampsState) => state.stamps.units.map(unit => unit.tenants);

describe("deployment stamps", () => {
  it("starts with the same tenants in one deployment and in one stamp, with no failures", () => {
    const initial = stampsModel.initial(defaultStampsConfig);
    expect(initial.single.units).toEqual([{ tenants: initialTenants, joined: 0, status: "healthy" }]);
    expect(tenantsPerStamp(initial)).toEqual([initialTenants, 0, 0, 0]);
    expect(initial.single).toMatchObject({ affected: 0, peak: 0, affectedPerStep: [] });
  });

  it("fills a stamp to its capacity before the directory opens the next one", () => {
    const states = run({ ...defaultStampsConfig, capacity: 6, duration: 1 }, 2);
    expect(tenantsPerStamp(states[1])).toEqual([6, 0, 0, 0]);
    expect(tenantsPerStamp(states[2])).toEqual([6, 2, 0, 0]);
    expect(states[2].stamps.units[1]).toMatchObject({ joined: 2 });
    expect(isDeployed(states[2].stamps.units[2])).toBe(false);
  });

  it("overloads the single deployment past its limit while the stamps keep headroom", () => {
    const states = run(defaultStampsConfig, 3);
    expect(states[2].single.headroom).toBe(-2);
    expect(states[2].stamps.headroom).toBe(4);
    expect(states[3].single.headroom).toBe(-4);
  });

  it("hits every tenant with an outage in the single deployment but only the first stamp's tenants otherwise", () => {
    const states = run(defaultStampsConfig, 6);
    expect(states[faultStart - 1].single.affected).toBe(0);
    expect(states.slice(3, 6).map(state => state.single.affected)).toEqual([10, 12, 14]);
    expect(states.slice(3, 6).map(state => state.stamps.affected)).toEqual([6, 6, 6]);
    expect(states[6].single.affected).toBe(0);
    expect(states[6].stamps.affected).toBe(0);
    expect(states[6].single.peak).toBe(14);
    expect(states[6].stamps.peak).toBe(6);
    expect(states[6].single.affectedPerStep).toEqual([0, 0, 10, 12, 14, 0]);
  });

  it("places new tenants away from the failing stamp and returns to it after recovery", () => {
    const config = { ...defaultStampsConfig, capacity: 10, growth: 1, duration: 2 };
    const states = run(config, 6);
    expect(tenantsPerStamp(states[2])).toEqual([6, 0, 0, 0]);
    expect(tenantsPerStamp(states[3])).toEqual([6, 1, 0, 0]);
    expect(tenantsPerStamp(states[4])).toEqual([6, 2, 0, 0]);
    expect(tenantsPerStamp(states[5])).toEqual([7, 2, 0, 0]);
    expect(states[4].stamps.affected).toBe(6);
  });

  it("holds the rollout on the other stamps while the first stamp has a bad release", () => {
    const states = run({ ...defaultStampsConfig, scenario: "rollout" }, 4);
    expect(states[4].stamps.units.map(unit => unit.status)).toEqual(["failing", "held", "healthy", "healthy"]);
    expect(states[4].stamps.units.slice(2).every(unit => !isDeployed(unit))).toBe(true);
    const outage = run(defaultStampsConfig, 4);
    expect(outage[4].stamps.units.map(unit => unit.status)).toEqual(["failing", "healthy", "healthy", "healthy"]);
  });

  it("never needs more stamps than are drawn, whatever the settings", () => {
    for (const capacity of [5, 6, 7, 8, 9, 10]) for (const growth of [1, 2]) for (const duration of [1, 2, 3, 4, 5]) {
      const last = run({ ...defaultStampsConfig, capacity, growth, duration }, endStep).at(-1) as StampsState;
      expect(last.tenants).toBe(initialTenants + growth * endStep);
      expect(last.stamps.units.reduce((sum, unit) => sum + unit.tenants, 0)).toBe(last.tenants);
      expect(last.stamps.units.slice(0, maxStamps - 1).every(unit => unit.tenants <= capacity)).toBe(true);
      expect(last.stamps.units).toHaveLength(maxStamps);
      expect(last.stamps.units.at(-1)?.tenants).toBeLessThanOrEqual(capacity);
    }
  });

  it("blast radius never exceeds one stamp's capacity, in every scenario", () => {
    for (const scenario of scenarios) {
      const last = run({ ...defaultStampsConfig, scenario, capacity: 5, duration: 5 }, endStep).at(-1) as StampsState;
      expect(last.stamps.peak).toBeLessThanOrEqual(5);
      expect(last.single.peak).toBeGreaterThan(last.stamps.peak);
    }
  });

  it("completes at the last step, ends the failure on time and replays identically", () => {
    const config = { ...defaultStampsConfig, duration: 5 };
    const states = run(config, endStep);
    expect(lastFaultStep(config)).toBe(7);
    expect(stampsModel.isComplete?.(states[endStep - 1])).toBe(false);
    expect(stampsModel.isComplete?.(states[endStep])).toBe(true);
    expect(states[endStep].faultActive).toBe(false);
    expect(run(config, endStep)).toEqual(states);
  });
});
