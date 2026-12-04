export const totalSlots = 8;
export const workloads = ["normal", "critical"] as const;
export type Workload = typeof workloads[number];

export type BulkheadConfig = {
  arrivals: Record<Workload, number>;
  duration: Record<Workload, number>;
  criticalSlots: number;
};

export const defaultBulkheadConfig: BulkheadConfig = {
  arrivals: { normal: 8, critical: 3 },
  duration: { normal: 3, critical: 1 },
  criticalSlots: 3,
};

type Job = { workload: Workload; number: number; slot: number; start: number; finish: number };
type Pool = { slots: number; jobs: readonly Job[] };

function schedule(slots: number, classes: readonly Workload[], config: BulkheadConfig): Pool {
  const availableAt = Array<number>(slots).fill(0);
  const jobs: Job[] = [];
  for (const workload of classes) {
    for (let count = 0; count < config.arrivals[workload]; count++) {
      const start = Math.min(...availableAt);
      const finish = start + config.duration[workload];
      const slot = availableAt.indexOf(start);
      availableAt[slot] = finish;
      jobs.push({ workload, number: count + 1, slot, start, finish });
    }
  }
  return { slots, jobs };
}

function snapshot(pools: readonly Pool[], time: number) {
  const counts = () => ({ waiting: 0, running: 0, completed: 0, queueWait: 0 });
  const jobs = { normal: counts(), critical: counts() };
  const utilization = pools.map(pool => {
    let active = 0;
    const slotJobs = Array<Job | null>(pool.slots).fill(null);
    for (const job of pool.jobs) {
      const workload = jobs[job.workload];
      workload.queueWait += Math.min(time, job.start);
      if (job.start > time) {
        workload.waiting++;
      } else if (job.finish > time) {
        workload.running++;
        slotJobs[job.slot] = job;
        active++;
      } else {
        workload.completed++;
      }
    }
    return { slots: pool.slots, idle: pool.slots - active, slotJobs };
  });
  return { jobs, utilization };
}

export type PoolSnapshot = ReturnType<typeof snapshot>["utilization"][number];

export function simulateBulkhead(config: BulkheadConfig) {
  const shared = schedule(totalSlots, workloads, config);
  const normal = schedule(totalSlots - config.criticalSlots, ["normal"], config);
  const critical = schedule(config.criticalSlots, ["critical"], config);
  const finish = Math.max(0, ...[shared, normal, critical].flatMap(pool => pool.jobs.map(job => job.finish)));

  return Array.from({ length: finish + 1 }, (_, time) => ({
    time,
    shared: snapshot([shared], time),
    isolated: snapshot([normal, critical], time),
  }));
}
