import type { StepModel } from "../../simulation/useSimulation";

export const scenarios = ["outage", "rollout", "noisy"] as const;
export type Scenario = typeof scenarios[number];
export type StampsConfig = { scenario: Scenario; capacity: number; growth: number; duration: number };
export const defaultStampsConfig: StampsConfig = { scenario: "outage", capacity: 6, growth: 2, duration: 3 };

export const laneKinds = ["single", "stamps"] as const;
export type LaneKind = typeof laneKinds[number];

export const initialTenants = 4;
export const faultStart = 3;
export const endStep = 8;
// Largest case: 4 + 2 * 8 = 20 tenants at the smallest capacity of 5 fill exactly four stamps.
export const maxStamps = 4;

export type UnitStatus = "healthy" | "failing" | "held";
export type Unit = { tenants: number; joined: number; status: UnitStatus };

export type Lane = {
  units: readonly Unit[];
  affected: number;
  peak: number;
  headroom: number;
  affectedPerStep: readonly number[];
};

export type StampsState = { step: number; faultActive: boolean; tenants: number; single: Lane; stamps: Lane };

export function lastFaultStep(config: StampsConfig) {
  return faultStart + config.duration - 1;
}

export function isDeployed(unit: Unit) {
  return unit.tenants > 0;
}

function summarize(units: readonly Unit[], capacity: number, previous: Lane | null): Lane {
  const affected = units.reduce((sum, unit) => sum + (unit.status === "failing" ? unit.tenants : 0), 0);
  const deployed = units.filter(isDeployed);
  return {
    units,
    affected,
    peak: Math.max(previous?.peak ?? 0, affected),
    headroom: deployed.length * capacity - deployed.reduce((sum, unit) => sum + unit.tenants, 0),
    affectedPerStep: previous ? [...previous.affectedPerStep, affected] : [],
  };
}

function singleUnit(tenants: number, joined: number, failing: boolean): Unit {
  return { tenants, joined, status: failing ? "failing" : "healthy" };
}

// The tenant directory places a new tenant in the first stamp that has room and is not failing.
function placeArrivals(previous: readonly Unit[], arrivals: number, capacity: number, faultActive: boolean) {
  const tenants = Array.from({ length: maxStamps }, (_, index) => previous[index]?.tenants ?? 0);
  const joined = tenants.map(() => 0);
  for (let arrival = 0; arrival < arrivals; arrival++) {
    const target = tenants.findIndex((count, index) => count < capacity && !(faultActive && index === 0));
    const index = target < 0 ? maxStamps - 1 : target;
    tenants[index]++;
    joined[index]++;
  }
  return tenants.map((count, index) => ({ tenants: count, joined: joined[index] }));
}

function stampStatus(index: number, deployed: boolean, faultActive: boolean, scenario: Scenario): UnitStatus {
  if (!faultActive) return "healthy";
  if (index === 0) return "failing";
  return scenario === "rollout" && deployed ? "held" : "healthy";
}

export const stampsModel: StepModel<StampsConfig, StampsState> = {
  initial: config => ({
    step: 0,
    faultActive: false,
    tenants: initialTenants,
    single: summarize([singleUnit(initialTenants, 0, false)], config.capacity, null),
    stamps: summarize(placeArrivals([], initialTenants, config.capacity, false)
      .map(({ tenants }): Unit => ({ tenants, joined: 0, status: "healthy" })), config.capacity, null),
  }),
  advance(previous, config) {
    const step = previous.step + 1;
    const faultActive = step >= faultStart && step <= lastFaultStep(config);
    const tenants = previous.tenants + config.growth;
    const placed = placeArrivals(previous.stamps.units, config.growth, config.capacity, faultActive);
    const stamps = placed.map(({ tenants: count, joined }, index): Unit => ({
      tenants: count,
      joined,
      status: stampStatus(index, count > 0, faultActive, config.scenario),
    }));
    return {
      step,
      faultActive,
      tenants,
      single: summarize([singleUnit(tenants, config.growth, faultActive)], config.capacity, previous.single),
      stamps: summarize(stamps, config.capacity, previous.stamps),
    };
  },
  isComplete: state => state.step >= endStep,
};
