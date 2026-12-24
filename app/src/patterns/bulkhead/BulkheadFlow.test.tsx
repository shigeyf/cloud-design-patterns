import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BulkheadFlow } from "./BulkheadFlow";
import { defaultBulkheadConfig, simulateBulkhead } from "./model";

const text = {
  source: "Request source",
  shared: "Shared pool",
  isolated: "Bulkhead (separate pools)",
  normal: "Normal work",
  critical: "Critical work",
  dedicated: { normal: "Normal pool", critical: "Critical pool" },
  arrival: (time: number, workload: string, count: number) => `${time} s: ${count} ${workload}`,
  route: (workload: string, pool: string) => `${workload} → ${pool}`,
  notArrived: "Not yet arrived",
  criticalState: (waiting: number, running: number) => `${waiting} queued · ${running} running`,
};

function renderFrame(time: number, config = defaultBulkheadConfig) {
  const { beforeArrival, frames } = simulateBulkhead(config);
  const markup = renderToStaticMarkup(<BulkheadFlow frame={time < 0 ? beforeArrival : frames[time]}
    arrivals={config.arrivals} text={text} />);
  const isolated = markup.indexOf('data-lane="isolated"');
  return { shared: markup.slice(0, isolated), isolated: markup.slice(isolated) };
}

describe("Bulkhead flow", () => {
  it("stops critical arrivals in the full shared queue but sends them to dedicated slots", () => {
    const { shared, isolated } = renderFrame(1);
    expect(shared).toContain('data-from="source" data-to="queue" data-workload="critical"');
    expect(shared).toContain("3 queued · 0 running");
    expect(isolated).toContain('data-from="source" data-to="server" data-workload="critical"');
    expect(isolated).toContain("0 queued · 3 running");
    expect(renderFrame(3).shared).toContain('data-from="queue" data-to="server" data-workload="critical"');
  });

  it("splits a large arrival batch and omits movement when no requests arrive or start", () => {
    const config = { ...defaultBulkheadConfig, arrivals: { normal: 0, critical: 12 }, criticalSlots: 2 };
    const { isolated } = renderFrame(1, config);
    expect(isolated).toMatch(/data-to="queue" data-workload="critical"[^>]*>.*?×10/);
    expect(isolated).toMatch(/data-to="server" data-workload="critical"[^>]*>.*?×2/);
    expect(renderFrame(-1, config).isolated).not.toContain("bulkhead-packet");
    expect(renderFrame(0, config).shared).not.toContain("bulkhead-packet");
  });
});
