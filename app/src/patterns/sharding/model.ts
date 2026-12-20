import type { StepModel } from "../../simulation/useSimulation";

export type Scenario = "spread" | "hot" | "sequential";
export type Strategy = "hash" | "range";
export type ShardingConfig = { scenario: Scenario; strategy: Strategy; shards: number; capacity: number };
export const defaultShardingConfig: ShardingConfig = { scenario: "spread", strategy: "hash", shards: 4, capacity: 6 };

export const keySpace = 24;
export const requestsPerStep = 12;
export const hotKey = 7;
export const steps = 6;
const hashMultiplier = 0x9e3779b1;

export function requestKeys(scenario: Scenario, step: number): number[] {
  return Array.from({ length: requestsPerStep }, (_, index) => {
    const spread = (index * 7 + step * 5) % keySpace;
    if (scenario === "spread") return spread;
    if (scenario === "sequential") return keySpace + step * requestsPerStep + index;
    if (index % 3 !== 0) return hotKey;
    return spread === hotKey ? spread + 1 : spread;
  });
}

export const rangeSize = (shards: number) => Math.ceil(keySpace / shards);

// The last range is open-ended, so IDs beyond the existing key space always land on the last shard.
export function shardFor(key: number, strategy: Strategy, shards: number) {
  if (strategy === "hash") return (Math.imul(key + 1, hashMultiplier) >>> 16) % shards;
  return Math.min(shards - 1, Math.floor(key / rangeSize(shards)));
}

export function rangeLabel(index: number, shards: number) {
  const start = index * rangeSize(shards);
  return index === shards - 1 ? `${start}+` : `${start}–${start + rangeSize(shards) - 1}`;
}

export type Totals = { served: number; rejected: number };

export type ShardingState = {
  step: number;
  total: number;
  keys: readonly number[];
  loads: readonly number[];
  received: readonly number[];
  single: Totals;
  sharded: Totals;
};

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);
export const overflow = (load: number, capacity: number) => Math.max(0, load - capacity);

function add(totals: Totals, loads: readonly number[], capacity: number): Totals {
  const rejected = sum(loads.map(load => overflow(load, capacity)));
  return { served: totals.served + sum(loads) - rejected, rejected: totals.rejected + rejected };
}

export const shardingModel: StepModel<ShardingConfig, ShardingState> = {
  initial: ({ shards }) => ({
    step: 0, total: steps, keys: [], loads: Array(shards).fill(0), received: Array(shards).fill(0),
    single: { served: 0, rejected: 0 }, sharded: { served: 0, rejected: 0 },
  }),
  isComplete: state => state.step >= state.total,
  advance(previous, { scenario, strategy, shards, capacity }) {
    if (previous.step >= previous.total) return previous;
    const keys = requestKeys(scenario, previous.step);
    const loads = Array<number>(shards).fill(0);
    for (const key of keys) loads[shardFor(key, strategy, shards)] += 1;
    return {
      step: previous.step + 1,
      total: previous.total,
      keys,
      loads,
      received: loads.map((load, index) => (previous.received[index] ?? 0) + load),
      single: add(previous.single, [keys.length], capacity),
      sharded: add(previous.sharded, loads, capacity),
    };
  },
};
