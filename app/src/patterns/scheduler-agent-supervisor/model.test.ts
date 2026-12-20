import { describe, expect, it } from "vitest";
import { defaultSupervisorConfig, supervisorModel } from "./model";
import type { SupervisorConfig, SupervisorState } from "./model";

function run(config: SupervisorConfig, steps: number) {
  const states = [supervisorModel.initial(config)];
  for (let index = 0; index < steps; index++) states.push(supervisorModel.advance(states[index], config));
  return states;
}

const statuses = (state: SupervisorState, lane: "baseline" | "supervised") => state[lane].steps.map(({ status }) => status);

describe("scheduler agent supervisor", () => {
  it("runs each step in order and records the complete-by time only when supervised", () => {
    const states = run({ ...defaultSupervisorConfig, scenario: "slow" }, 2);
    expect(statuses(states[1], "supervised")).toEqual(["running", "waiting", "waiting"]);
    expect(states[1].supervised.steps[0]).toMatchObject({ attempts: 1, deadline: 3 });
    expect(states[1].baseline.steps[0]).toMatchObject({ attempts: 1, deadline: null });
    expect(statuses(states[2], "supervised")).toEqual(["done", "running", "waiting"]);
    expect(states[2].supervised.steps[1]).toMatchObject({ attempts: 1, deadline: 4, agent: "slow" });
  });

  it("retries after the deadline until a transient fault clears, while the unsupervised task stays stuck", () => {
    const states = run(defaultSupervisorConfig, 11);
    expect(states[4].supervised.steps[1]).toMatchObject({ attempts: 2, deadline: 6 });
    expect(states[4].supervised.events.map(({ kind }) => kind)).toEqual(["retry"]);
    expect(states[8].supervised).toMatchObject({ task: "completed", retries: 2, charges: 1 });
    expect(states[8].doneAt).toBe(8);
    expect(states[11].baseline).toMatchObject({ task: "running", charges: 0, retries: 0 });
    expect(statuses(states[11], "baseline")).toEqual(["done", "running", "waiting"]);
    expect(states[11].baseline.steps[1].agent).toBe("crashed");
    expect(supervisorModel.isComplete?.(states[10])).toBe(false);
    expect(supervisorModel.isComplete?.(states[11])).toBe(true);
  });

  it("gives up at the retry limit and undoes the completed steps", () => {
    const config = { ...defaultSupervisorConfig, scenario: "permanent" } as const;
    const states = run(config, 11);
    expect(states[9].supervised.retries).toBe(3);
    expect(states[10].supervised).toMatchObject({ task: "compensating" });
    expect(statuses(states[10], "supervised")).toEqual(["done", "failed", "waiting"]);
    expect(states[11].supervised.task).toBe("cancelled");
    expect(statuses(states[11], "supervised")).toEqual(["undone", "failed", "waiting"]);
    expect(states[11].supervised.log.map(({ kind }) => kind).slice(-3)).toEqual(["giveUp", "compensate", "cancelled"]);
  });

  it("gives up immediately when no retries are allowed", () => {
    const states = run({ ...defaultSupervisorConfig, scenario: "permanent", retries: 0 }, 5);
    expect(states[4].supervised.task).toBe("compensating");
    expect(states[5].supervised.task).toBe("cancelled");
    expect(states[5].supervised.retries).toBe(0);
  });

  it("charges twice when a slow, non-idempotent step is retried, and once when it is idempotent", () => {
    const slow = run({ ...defaultSupervisorConfig, scenario: "slow" }, 6);
    expect(slow[5].supervised.events.map(({ kind }) => kind)).toEqual(["ignored", "response", "dispatch"]);
    expect(slow[6].supervised).toMatchObject({ task: "completed", charges: 2, retries: 1 });
    expect(slow[6].baseline).toMatchObject({ task: "completed", charges: 1 });

    const idempotent = run({ ...defaultSupervisorConfig, scenario: "idempotent" }, 6);
    expect(idempotent[6].supervised).toMatchObject({ task: "completed", charges: 1, retries: 1 });
  });

  it("ignores a response that arrives after the Scheduler gave up, but the charge was still applied", () => {
    const states = run({ ...defaultSupervisorConfig, scenario: "slow", retries: 0 }, 5);
    expect(states[5].supervised.events.map(({ kind }) => kind)).toContain("ignored");
    expect(states[5].supervised).toMatchObject({ task: "cancelled", charges: 1 });
  });

  it("lengthens the detection delay with a longer complete-by time", () => {
    const short = run({ ...defaultSupervisorConfig, timeout: 1 }, 12);
    const long = run({ ...defaultSupervisorConfig, timeout: 4 }, 24);
    expect(short.findIndex(state => state.supervised.task === "completed")).toBeLessThan(long.findIndex(state => state.supervised.task === "completed"));
  });

  it("is deterministic and restarts from the same initial state", () => {
    const first = run(defaultSupervisorConfig, 9);
    const second = run(defaultSupervisorConfig, 9);
    expect(second).toEqual(first);
    expect(supervisorModel.initial(defaultSupervisorConfig)).toEqual(first[0]);
    expect(first[0]).toMatchObject({ step: 0, doneAt: null });
  });
});
