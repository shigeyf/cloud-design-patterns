import type { StepModel } from "../../simulation/useSimulation";

export type SidecarScenario = "adopt" | "failure" | "upgrade";
export type SidecarConfig = { scenario: SidecarScenario };
export type Lane = "library" | "sidecar";
export type AppId = "java" | "python" | "go" | "main";
export type HelperState = "absent" | "ok" | "leaking" | "failed" | "restarting";
export type AppView = {
  app: AppId;
  codeChanged: boolean;
  helper: HelperState;
  version: 1 | 2 | null;
  running: boolean;
};
export type Tick = { served: boolean; shipped: boolean };
export type MetricKey =
  | "codeChanges" | "helperBuilds" | "templateEdits" | "withCapability"
  | "okRequests" | "failedRequests" | "telemetryGap" | "appRestarts"
  | "appRollouts" | "onNewVersion";
export type LaneView = {
  apps: readonly AppView[];
  ticks: readonly Tick[];
  metrics: Partial<Record<MetricKey, number>>;
};
export type SidecarState = { step: number; total: number };

export const defaultSidecarConfig: SidecarConfig = { scenario: "adopt" };
export const requestsPerTick = 10;

const languageApps: readonly AppId[] = ["java", "python", "go"];
// Helper life cycle per tick. The same fault hits both lanes.
const failurePhases: readonly HelperState[] = ["ok", "leaking", "failed", "restarting", "ok"];
const steps: Record<SidecarScenario, number> = { adopt: languageApps.length, failure: failurePhases.length, upgrade: languageApps.length };

export const stepCount = (scenario: SidecarScenario) => steps[scenario];

export const sidecarModel: StepModel<SidecarConfig, SidecarState> = {
  initial: ({ scenario }) => ({ step: 0, total: steps[scenario] }),
  isComplete: ({ step, total }) => step >= total,
  advance: previous => ({ ...previous, step: Math.min(previous.step + 1, previous.total) }),
};

function languageView(lane: Lane, scenario: "adopt" | "upgrade", step: number): LaneView {
  const apps = languageApps.map<AppView>((app, index) => {
    const touched = index < step;
    return {
      app,
      codeChanged: lane === "library" && touched,
      helper: scenario === "adopt" && !touched ? "absent" : "ok",
      version: scenario === "adopt" ? (touched ? 1 : null) : touched ? 2 : 1,
      running: true,
    };
  });
  const library = lane === "library";
  return {
    apps,
    ticks: [],
    metrics: scenario === "adopt"
      ? { codeChanges: library ? step : 0, helperBuilds: library ? step : Math.min(step, 1), templateEdits: library ? 0 : step, withCapability: step }
      : { codeChanges: library ? step : 0, templateEdits: library ? 0 : step, appRollouts: step, onNewVersion: step },
  };
}

function failureView(lane: Lane, step: number): LaneView {
  const phase = failurePhases[Math.max(step, 1) - 1];
  const helperDown = phase === "failed" || phase === "restarting";
  // An in-process helper shares the app's fate; a sidecar container does not.
  const running = lane === "sidecar" || !helperDown;
  const ticks = failurePhases.slice(0, step).map<Tick>(state => ({
    served: lane === "sidecar" || (state !== "failed" && state !== "restarting"),
    shipped: state === "ok" || state === "leaking",
  }));
  const served = ticks.filter(tick => tick.served).length;
  return {
    apps: [{ app: "main", codeChanged: false, helper: phase, version: 1, running }],
    ticks,
    metrics: {
      okRequests: served * requestsPerTick,
      failedRequests: (ticks.length - served) * requestsPerTick,
      telemetryGap: ticks.filter(tick => !tick.shipped).length,
      appRestarts: lane === "library" && step >= 4 ? 1 : 0,
    },
  };
}

export function snapshot(scenario: SidecarScenario, lane: Lane, step: number): LaneView {
  return scenario === "failure" ? failureView(lane, step) : languageView(lane, scenario, step);
}

export const metricKeys: Record<SidecarScenario, readonly MetricKey[]> = {
  adopt: ["codeChanges", "helperBuilds", "templateEdits", "withCapability"],
  failure: ["okRequests", "failedRequests", "telemetryGap", "appRestarts"],
  upgrade: ["codeChanges", "templateEdits", "appRollouts", "onNewVersion"],
};
