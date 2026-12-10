import { describe, expect, it } from "vitest";
import { appCapacity, defaultHostingConfig, deployStep, endStep, hitRatio, hostingModel, split } from "./model";
import type { HostingConfig, HostingState } from "./model";

function run(config: HostingConfig, steps: number) {
  const states: HostingState[] = [hostingModel.initial(config)];
  for (let index = 0; index < steps; index++) states.push(hostingModel.advance(states[index], config));
  return states;
}

const config = (overrides: Partial<HostingConfig>) => ({ ...defaultHostingConfig, ...overrides });
const staleSteps = (states: readonly HostingState[]) => states.slice(1).map(state => state.offloaded.stale);

describe("static content hosting", () => {
  it("splits traffic into static and dynamic requests and always leaves both kinds", () => {
    expect(split(defaultHostingConfig)).toEqual({ staticRequests: 14, dynamicRequests: 6 });
    for (const share of [10, 90]) {
      const { staticRequests, dynamicRequests } = split(config({ share, traffic: 10 }));
      expect(staticRequests).toBeGreaterThanOrEqual(1);
      expect(dynamicRequests).toBeGreaterThanOrEqual(1);
    }
  });

  it("saturates the app server when it also serves static files, and keeps latency growing", () => {
    const states = run(defaultHostingConfig, 3);
    expect(states.slice(1).map(state => state.direct.backlog)).toEqual([4, 8, 12]);
    expect(states.slice(1).map(state => state.direct.dynamicLatency)).toEqual([13, 15, 18]);
    expect(states[1].direct.load).toBe(125);
  });

  it("leaves the app server with only dynamic requests once static content is offloaded", () => {
    const states = run(defaultHostingConfig, 3);
    for (const state of states.slice(1)) {
      expect(state.offloaded).toMatchObject({ appReceived: 6, load: 38, backlog: 0, dynamicLatency: 10 });
    }
    expect(states[3].offloaded.staticLatency).toBeLessThan(states[3].direct.staticLatency);
  });

  it("misses once to fill the cache, then hits until the TTL expires", () => {
    const states = run(config({ ttl: 3 }), 7);
    expect(states.slice(1).map(state => state.offloaded.misses)).toEqual([1, 0, 0, 1, 0, 0, 1]);
    expect(states[1].offloaded).toMatchObject({ hits: 13, staticLatency: 3 });
    expect(states[2].offloaded.staticLatency).toBe(2);
    expect(hitRatio(states[7].offloaded)).toBe(Math.round(100 * (14 * 7 - 3) / (14 * 7)));
  });

  it("never serves stale content in a steady state or from the app server", () => {
    const steady = run(defaultHostingConfig, endStep(defaultHostingConfig));
    expect(staleSteps(steady).every(stale => stale === 0)).toBe(true);
    const deployed = run(config({ scenario: "unversioned" }), endStep(config({ scenario: "unversioned" })));
    expect(deployed.every(state => state.direct.stale === 0)).toBe(true);
  });

  it("serves the old version from the cache until the TTL expires when the URL stays the same", () => {
    const states = run(config({ scenario: "unversioned" }), 9);
    expect(staleSteps(states)).toEqual([0, 0, 14, 14, 14, 0, 0, 0, 0]);
    expect(states[5].offloaded.cache).toEqual({ version: 1, filledAt: 1 });
    expect(states[6].offloaded).toMatchObject({ misses: 1, cache: { version: 2, filledAt: 6 } });
  });

  it("limits staleness to the purge propagation delay", () => {
    const states = run(config({ scenario: "purge" }), 7);
    expect(staleSteps(states)).toEqual([0, 0, 14, 0, 0, 0, 0]);
    expect(states[4].offloaded).toMatchObject({ misses: 1, cache: { version: 2, filledAt: deployStep + 1 } });
  });

  it("avoids stale content with versioned URLs at the cost of one fetch of the new version", () => {
    const states = run(config({ scenario: "versioned" }), 7);
    expect(staleSteps(states).every(stale => stale === 0)).toBe(true);
    expect(states[deployStep].offloaded.misses).toBe(1);
    expect(states[deployStep].offloaded.cache?.version).toBe(2);
  });

  it("keeps the app server healthy when the traffic fits its capacity even without offloading", () => {
    const states = run(config({ traffic: appCapacity, share: 50 }), 4);
    expect(states[4].direct).toMatchObject({ backlog: 0, load: 100, staticLatency: 10 });
  });

  it("completes after the scheduled steps and replays identically", () => {
    const stale = config({ scenario: "unversioned", ttl: 2 });
    const states = run(stale, endStep(stale));
    expect(endStep(stale)).toBe(6);
    expect(hostingModel.isComplete?.(states[5])).toBe(false);
    expect(hostingModel.isComplete?.(states[6])).toBe(true);
    expect(run(stale, endStep(stale))).toEqual(states);
  });
});
