import { describe, expect, it } from "vitest";
import { defaultBulkheadConfig, simulateBulkhead, totalSlots } from "./model";

describe("bulkhead", () => {
  it("protects critical work from a saturated shared queue without adding slots", () => {
    const frames = simulateBulkhead(defaultBulkheadConfig);
    const first = frames[0];
    expect(first.shared.utilization).toMatchObject([{ slots: totalSlots, idle: 0 }]);
    expect(first.isolated.utilization).toMatchObject([{ slots: 5, idle: 0 }, { slots: 3, idle: 0 }]);
    expect(first.shared.utilization[0].slotJobs.every(job => job?.workload === "normal")).toBe(true);
    expect(first.isolated.utilization[1].slotJobs.every(job => job?.workload === "critical")).toBe(true);
    expect(first.shared.jobs.critical).toMatchObject({ waiting: 3, running: 0 });
    expect(first.isolated.jobs.critical).toMatchObject({ waiting: 0, running: 3 });
    expect(frames[1].isolated.jobs.critical.completed).toBe(3);
    expect(frames[1].isolated.utilization[1].slotJobs).toEqual([null, null, null]);
    expect(frames[3].shared.utilization[0].slotJobs[0]).toMatchObject({ workload: "critical", start: 3 });
    expect(frames.at(-1)?.shared.jobs.critical.queueWait).toBe(9);
    expect(frames.at(-1)?.isolated.jobs.critical.queueWait).toBe(0);
  });

  it("leaves reserved slots idle even while normal work waits", () => {
    const [frame] = simulateBulkhead({ ...defaultBulkheadConfig, arrivals: { normal: 8, critical: 1 } });
    expect(frame.shared.jobs.normal.waiting).toBe(0);
    expect(frame.isolated.jobs.normal.waiting).toBe(3);
    expect(frame.isolated.utilization[1]).toMatchObject({ slots: 3, idle: 2 });
    expect(frame.isolated.utilization[1].slotJobs.slice(1)).toEqual([null, null]);
  });

  it("reacts to both workloads' durations, but only within the affected isolated pool", () => {
    const config = { ...defaultBulkheadConfig, arrivals: { normal: 8, critical: 4 } };
    const slowNormal = simulateBulkhead(config);
    const fastNormal = simulateBulkhead({ ...config, duration: { normal: 1, critical: 1 } });
    const slowCritical = simulateBulkhead({ ...config, duration: { normal: 3, critical: 3 } });
    expect(slowNormal[1].shared.jobs.critical.waiting).toBe(4);
    expect(fastNormal[1].shared.jobs.critical.running).toBe(4);
    expect(slowNormal[1].isolated.jobs.critical).toEqual(fastNormal[1].isolated.jobs.critical);
    expect(slowCritical[1].isolated.jobs.critical).toMatchObject({ waiting: 1, running: 3, completed: 0 });
    expect(slowCritical[1].isolated.jobs.normal).toEqual(slowNormal[1].isolated.jobs.normal);
  });

  it("moves capacity between pools when the reservation changes", () => {
    const [frame] = simulateBulkhead({ ...defaultBulkheadConfig, criticalSlots: 2 });
    expect(frame.isolated.jobs.critical.waiting).toBe(1);
    expect(frame.isolated.jobs.normal.waiting).toBe(2);
    expect(frame.isolated.utilization.map(pool => pool.slots)).toEqual([6, 2]);
  });
});
