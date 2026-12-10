import { describe, expect, it } from "vitest";
import {
  defaultShardingConfig, hotKey, keySpace, overflow, requestKeys, requestsPerStep, shardFor, shardingModel, steps,
} from "./model";
import type { ShardingConfig, ShardingState } from "./model";

function run(overrides: Partial<ShardingConfig> = {}) {
  const config = { ...defaultShardingConfig, ...overrides };
  const states: ShardingState[] = [];
  let state = shardingModel.initial(config);
  while (!shardingModel.isComplete?.(state)) {
    state = shardingModel.advance(state, config);
    states.push(state);
  }
  return states;
}

const peak = (loads: readonly number[]) => loads.indexOf(Math.max(...loads));

describe("sharding", () => {
  it("routes every key to exactly one valid shard and keeps routing stable", () => {
    for (const strategy of ["hash", "range"] as const) {
      for (let shards = 2; shards <= 6; shards++) {
        for (const key of [0, hotKey, keySpace - 1, keySpace, 500]) {
          const shard = shardFor(key, strategy, shards);
          expect(shard).toBeGreaterThanOrEqual(0);
          expect(shard).toBeLessThan(shards);
          expect(shardFor(key, strategy, shards)).toBe(shard);
        }
      }
    }
  });

  it("accounts for every request of a step and carries the totals forward", () => {
    const states = run();
    expect(states).toHaveLength(steps);
    states.forEach((state, index) => {
      expect(state.step).toBe(index + 1);
      expect(state.total).toBe(steps);
      expect(state.keys).toHaveLength(requestsPerStep);
      expect(state.loads.reduce((a, b) => a + b, 0)).toBe(requestsPerStep);
      expect(state.single.served + state.single.rejected).toBe((index + 1) * requestsPerStep);
      expect(state.sharded.served + state.sharded.rejected).toBe((index + 1) * requestsPerStep);
    });
    expect(states.at(-1)?.received.reduce((a, b) => a + b, 0)).toBe(steps * requestsPerStep);
  });

  it("rejects exactly the load above capacity and nothing at the boundary", () => {
    expect(overflow(6, 6)).toBe(0);
    expect(overflow(7, 6)).toBe(1);
    expect(run({ capacity: requestsPerStep }).at(-1)?.single.rejected).toBe(0);
    expect(run({ capacity: requestsPerStep - 1 }).at(-1)?.single.rejected).toBe(steps);
  });

  it("spreads even keys so the shards absorb load that overflows a single store", () => {
    const last = run().at(-1);
    expect(last?.single.rejected).toBe(steps * (requestsPerStep - defaultShardingConfig.capacity));
    expect(last?.sharded.rejected).toBe(0);
  });

  it("overloads only the shard that owns a hot key, regardless of the shard count", () => {
    for (const shards of [2, 4, 6]) {
      const states = run({ scenario: "hot", shards });
      const hotShard = shardFor(hotKey, "hash", shards);
      for (const { loads } of states) {
        expect(peak(loads)).toBe(hotShard);
        expect(loads[hotShard]).toBeGreaterThanOrEqual(8);
      }
      const last = states.at(-1);
      expect(last?.sharded.rejected).toBeGreaterThan(0);
      expect(last?.sharded.rejected).toBeLessThan(last?.single.rejected ?? 0);
    }
    expect(run({ scenario: "hot", shards: 6 }).at(-1)?.loads.filter(load => load <= 2).length).toBeGreaterThanOrEqual(4);
  });

  it("sends growing IDs to the last range shard but scatters them with hash", () => {
    const ranged = run({ scenario: "sequential", strategy: "range" });
    expect(ranged.every(({ loads }) => loads.at(-1) === requestsPerStep)).toBe(true);
    expect(ranged.at(-1)?.sharded.rejected).toBe(ranged.at(-1)?.single.rejected);
    const hashed = run({ scenario: "sequential", strategy: "hash" });
    expect(hashed.at(-1)?.sharded.rejected).toBe(0);
    expect(hashed.every(({ loads }) => Math.max(...loads) < requestsPerStep)).toBe(true);
  });

  it("generates the same keys for the same step and stays inside the intended key space", () => {
    expect(requestKeys("spread", 3)).toEqual(requestKeys("spread", 3));
    expect(new Set(requestKeys("spread", 0)).size).toBe(requestsPerStep);
    expect(requestKeys("hot", 2).filter(key => key === hotKey)).toHaveLength(8);
    expect(Math.min(...requestKeys("sequential", 0))).toBe(keySpace);
  });

  it("is deterministic after reset and stops at the end", () => {
    expect(run({ scenario: "hot" })).toEqual(run({ scenario: "hot" }));
    const config = { ...defaultShardingConfig, shards: 3 };
    expect(shardingModel.initial(config)).toEqual(shardingModel.initial(config));
    expect(shardingModel.initial(config).loads).toHaveLength(3);
    const done = run().at(-1);
    expect(done && shardingModel.advance(done, defaultShardingConfig)).toBe(done);
  });
});
