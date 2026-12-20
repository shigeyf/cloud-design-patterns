import type { StepModel } from "../../simulation/useSimulation";

export const scenarios = ["crash", "dependency", "shared"] as const;
export type Scenario = typeof scenarios[number];
export type HealthConfig = { scenario: Scenario; threshold: number; duration: number };
export const defaultHealthConfig: HealthConfig = { scenario: "dependency", threshold: 2, duration: 6 };

export const requestsPerStep = 4;
export const faultStart = 2;
export const instanceCount = 2;
export const probeKinds = ["ping", "deep"] as const;
export type ProbeKind = typeof probeKinds[number];
export type Probe = "200" | "503" | "timeout";

export type InstanceView = {
  failing: boolean;
  inRotation: boolean;
  probe: Probe;
  failedProbes: number;
  routed: number;
  errors: number;
};

export type Lane = {
  instances: readonly InstanceView[];
  served: number;
  errors: number;
  errorsPerStep: readonly number[];
};

export type HealthState = {
  step: number;
  faultActive: boolean;
  endStep: number;
  ping: Lane;
  deep: Lane;
};

const affected: Record<Scenario, readonly boolean[]> = {
  crash: [false, true],
  dependency: [false, true],
  shared: [true, true],
};

export function lastFaultStep(config: HealthConfig) {
  return faultStart + config.duration - 1;
}

function probeResult(kind: ProbeKind, scenario: Scenario, failing: boolean): Probe {
  if (!failing) return "200";
  if (scenario === "crash") return "timeout";
  return kind === "deep" ? "503" : "200";
}

// App Service never excludes every instance, and by default at most half of them.
function excluded(failedProbes: readonly number[], threshold: number) {
  const unhealthy = failedProbes.flatMap((failed, index) => failed >= threshold ? [index] : []);
  if (unhealthy.length === failedProbes.length) return new Set<number>();
  return new Set(unhealthy.slice(0, Math.floor(failedProbes.length / 2)));
}

function emptyLane(): Lane {
  const instance: InstanceView = { failing: false, inRotation: true, probe: "200", failedProbes: 0, routed: 0, errors: 0 };
  return { instances: Array.from({ length: instanceCount }, () => instance), served: 0, errors: 0, errorsPerStep: [] };
}

function advanceLane(lane: Lane, kind: ProbeKind, failing: readonly boolean[], config: HealthConfig): Lane {
  const receiving = lane.instances.flatMap(({ inRotation }, index) => inRotation ? [index] : []);
  const routed = lane.instances.map((_, index) => {
    const position = receiving.indexOf(index);
    if (position < 0) return 0;
    return Math.floor(requestsPerStep / receiving.length) + Number(position < requestsPerStep % receiving.length);
  });
  const probes = failing.map(isFailing => probeResult(kind, config.scenario, isFailing));
  const failedProbes = lane.instances.map(({ failedProbes: previous }, index) =>
    probes[index] === "200" ? 0 : previous + 1);
  const out = excluded(failedProbes, config.threshold);
  const instances = lane.instances.map((_, index): InstanceView => ({
    failing: failing[index],
    inRotation: !out.has(index),
    probe: probes[index],
    failedProbes: failedProbes[index],
    routed: routed[index],
    errors: failing[index] ? routed[index] : 0,
  }));
  const errors = instances.reduce((sum, instance) => sum + instance.errors, 0);
  return {
    instances,
    served: lane.served + requestsPerStep - errors,
    errors: lane.errors + errors,
    errorsPerStep: [...lane.errorsPerStep, errors],
  };
}

export const healthModel: StepModel<HealthConfig, HealthState> = {
  initial: config => ({ step: 0, faultActive: false, endStep: lastFaultStep(config) + 2, ping: emptyLane(), deep: emptyLane() }),
  advance(previous, config) {
    const step = previous.step + 1;
    const faultActive = step >= faultStart && step <= lastFaultStep(config);
    const failing = affected[config.scenario].map(isAffected => faultActive && isAffected);
    return {
      step,
      faultActive,
      endStep: previous.endStep,
      ping: advanceLane(previous.ping, "ping", failing, config),
      deep: advanceLane(previous.deep, "deep", failing, config),
    };
  },
  isComplete: state => state.step >= state.endStep,
};
