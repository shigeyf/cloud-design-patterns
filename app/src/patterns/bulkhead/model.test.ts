import { describe, expect, it } from "vitest";
import { defaultBulkheadConfig, simulateBulkhead, totalSlots } from "./model";

describe("bulkhead", () => {
  it("protects critical work from a saturated shared queue without adding slots", () => {
    const { beforeArrival, frames } = simulateBulkhead(defaultBulkheadConfig);
    const [first, second] = frames;
    expect(beforeArrival.shared.utilization[0].idle).toBe(totalSlots);
    expect(beforeArrival.shared.jobs.normal.arrived).toBe(0);
    expect(first.shared.utilization).toMatchObject([{ slots: totalSlots, idle: 0 }]);
    expect(first.isolated.utilization).toMatchObject([{ slots: 5, idle: 0 }, { slots: 3, idle: 3 }]);
    expect(first.shared.utilization[0].slotJobs.every(job => job?.workload === "normal")).toBe(true);
    expect(first.shared.jobs.critical).toEqual({ arrived: 0, waiting: 0, running: 0, completed: 0, queueWait: 0 });
    expect(first.isolated.jobs.critical).toEqual(first.shared.jobs.critical);
    expect(second.shared.jobs.critical).toMatchObject({ arrived: 3, waiting: 3, running: 0, queueWait: 0 });
    expect(second.isolated.jobs.critical).toMatchObject({ arrived: 3, waiting: 0, running: 3, queueWait: 0 });
    expect(frames[2].shared.jobs.critical.queueWait).toBe(3);
    expect(frames[2].isolated.jobs.critical.completed).toBe(3);
    expect(frames[3].shared.utilization[0].slotJobs[0]).toMatchObject({ workload: "critical", start: 3 });
    expect(frames.at(-1)?.shared.jobs.critical.queueWait).toBe(6);
    expect(frames.at(-1)?.isolated.jobs.critical.queueWait).toBe(0);
  });

  it("leaves reserved slots idle even while normal work waits", () => {
    const { frames: [, frame] } = simulateBulkhead({ ...defaultBulkheadConfig, arrivals: { normal: 8, critical: 1 } });
    expect(frame.shared.jobs.normal.waiting).toBe(0);
    expect(frame.isolated.jobs.normal.waiting).toBe(3);
    expect(frame.isolated.utilization[1]).toMatchObject({ slots: 3, idle: 2 });
    expect(frame.isolated.utilization[1].slotJobs.slice(1)).toEqual([null, null]);
  });

  it("reacts to both workloads' durations, but only within the affected isolated pool", () => {
    const config = { ...defaultBulkheadConfig, arrivals: { normal: 8, critical: 4 } };
    const { frames: slowNormal } = simulateBulkhead(config);
    const { frames: fastNormal } = simulateBulkhead({ ...config, duration: { normal: 1, critical: 1 } });
    const { frames: slowCritical } = simulateBulkhead({ ...config, duration: { normal: 3, critical: 3 } });
    expect(slowNormal[1].shared.jobs.critical.waiting).toBe(4);
    expect(fastNormal[1].shared.jobs.critical.running).toBe(4);
    expect(slowNormal[1].isolated.jobs.critical).toEqual(fastNormal[1].isolated.jobs.critical);
    expect(slowCritical[2].isolated.jobs.critical).toMatchObject({ waiting: 1, running: 3, completed: 0 });
    expect(slowCritical[2].isolated.jobs.normal).toEqual(slowNormal[2].isolated.jobs.normal);
  });

  it("moves capacity between pools when the reservation changes", () => {
    const { frames: [, frame] } = simulateBulkhead({ ...defaultBulkheadConfig, criticalSlots: 2 });
    expect(frame.isolated.jobs.critical.waiting).toBe(1);
    expect(frame.isolated.jobs.normal.waiting).toBe(2);
    expect(frame.isolated.utilization.map(pool => pool.slots)).toEqual([6, 2]);
  });

  it("uses an already idle shared slot at critical arrival without forcing any queue wait", () => {
    const { frames } = simulateBulkhead({ ...defaultBulkheadConfig, arrivals: { normal: 7, critical: 1 } });
    expect(frames[0].shared.utilization[0].idle).toBe(1);
    expect(frames[1].shared.jobs.critical).toMatchObject({ waiting: 0, running: 1, queueWait: 0 });
    expect(frames[1].shared.utilization[0].slotJobs[7]).toMatchObject({ workload: "critical", start: 1 });
  });
});
