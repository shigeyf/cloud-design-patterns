import { describe, expect, it } from "vitest";
import { defaultLeaderConfig, faultStart, lastFaultStep, leaderModel, renewEvery } from "./model";
import type { LeaderConfig, LeaderState } from "./model";

function run(config: LeaderConfig, steps: number) {
  const states = [leaderModel.initial(config)];
  for (let index = 0; index < steps; index++) states.push(leaderModel.advance(states[index], config));
  return states;
}

const executors = (states: readonly LeaderState[], lane: "baseline" | "election") => states.slice(1).map(state => state[lane].history.at(-1));

describe("leader election", () => {
  it("elects the first candidate and keeps exactly one leader renewing the lease", () => {
    const states = run(defaultLeaderConfig, 3);
    expect(states[1].election.lease).toEqual({ holder: 0, expiresAt: 7 });
    expect(states[1].election.instances.map(instance => instance.lease)).toEqual(["acquired", "refused", "refused"]);
    expect(states[1].election.note).toBe("elected");
    expect(states[3].election.lease).toEqual({ holder: 0, expiresAt: 9 });
    expect(renewEvery(6)).toBe(2);
    expect(executors(states, "election")).toEqual([[0], [0], [0]]);
  });

  it("fails over only after the crashed leader's lease expires, while a fixed coordinator stays down for the whole outage", () => {
    const states = run(defaultLeaderConfig, 15);
    expect(executors(states, "election").slice(2, 10)).toEqual([[0], [], [], [], [], [], [1], [1]]);
    expect(states[9].election.note).toBe("failover");
    expect(states[8].election.note).toBe("waiting");
    expect(states[15].election).toMatchObject({ gaps: 5, duplicates: 0 });
    expect(states[11].baseline.gaps).toBe(8);
    expect(states[12].baseline.history.at(-1)).toEqual([0]);
    expect(states[15].baseline).toMatchObject({ gaps: 8, duplicates: 0 });
    expect(states[12].election.instances[0]).toMatchObject({ role: "candidate", lease: "refused" });
  });

  it("shortens the leaderless gap with a shorter lease", () => {
    const states = run({ ...defaultLeaderConfig, lease: 3 }, 12);
    expect(states[12].election.gaps).toBe(2);
    expect(states[12].election.lease.holder).toBe(1);
  });

  it("makes uncoordinated instances run the job in parallel through the fault", () => {
    const states = run({ ...defaultLeaderConfig, scenario: "uncoordinated" }, 15);
    expect(executors(states, "baseline").slice(2, 6)).toEqual([[0, 1, 2], [1, 2], [1, 2], [1, 2]]);
    expect(states[15].baseline).toMatchObject({ gaps: 0, duplicates: 22 });
    expect(states[15].election).toMatchObject({ gaps: 5, duplicates: 0 });
  });

  it("lets a stalled leader that resumes after failover write once before it learns it lost the lease", () => {
    const states = run({ ...defaultLeaderConfig, scenario: "stall" }, 15);
    expect(states[12].election.history.at(-1)).toEqual([0, 1]);
    expect(states[12].election).toMatchObject({ note: "stale", duplicates: 1 });
    expect(states[12].election.instances.map(instance => [instance.role, instance.lease])).toEqual([["stale", "lost"], ["leader", "none"], ["candidate", "refused"]]);
    expect(states[13].election.history.at(-1)).toEqual([1]);
    expect(states[15].election.duplicates).toBe(1);
  });

  it("stops a stalled leader from writing when it checks its own lease first", () => {
    const states = run({ ...defaultLeaderConfig, scenario: "guarded" }, 15);
    expect(states[12].election.history.at(-1)).toEqual([1]);
    expect(states[12].election).toMatchObject({ note: "stopped", duplicates: 0 });
    expect(states[12].election.instances[0]).toMatchObject({ role: "candidate", lease: "stopped", executed: false });
  });

  it("keeps the leader when a stall ends before the lease expires", () => {
    const states = run({ ...defaultLeaderConfig, scenario: "stall", outage: 2 }, 10);
    expect(executors(states, "election").slice(2, 7)).toEqual([[0], [], [], [0], [0]]);
    expect(states[6].election.note).toBe("resumed");
    expect(states[10].election).toMatchObject({ gaps: 2, duplicates: 0 });
    expect(states[10].election.lease.holder).toBe(0);
  });

  it("renews an expired lease when nobody else has taken it, but a guarded leader re-acquires it explicitly", () => {
    const unguarded = run({ ...defaultLeaderConfig, scenario: "stall", outage: 5 }, 9);
    expect(unguarded[9].election).toMatchObject({ note: "resumed", duplicates: 0 });
    expect(unguarded[9].election.instances[0].lease).toBe("renewed");
    const guarded = run({ ...defaultLeaderConfig, scenario: "guarded", outage: 5 }, 9);
    expect(guarded[9].election.note).toBe("reacquired");
    expect(guarded[9].election.instances[0]).toMatchObject({ role: "leader", executed: true });
    expect(guarded[9].election.lease.holder).toBe(0);
  });

  it("completes after the fault and the lease have both run their course, and replays identically", () => {
    const config = { ...defaultLeaderConfig, outage: 2 };
    const states = run(config, 13);
    expect(lastFaultStep(config)).toBe(faultStart + 1);
    expect(leaderModel.isComplete?.(states[states[0].endStep - 1])).toBe(false);
    expect(leaderModel.isComplete?.(states[states[0].endStep])).toBe(true);
    expect(run(config, 13)).toEqual(states);
  });
});
