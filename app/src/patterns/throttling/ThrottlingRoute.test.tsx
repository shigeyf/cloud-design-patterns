import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { defaultThrottlingConfig, simulateThrottling } from "./model";
import { ThrottlingRoute } from "./ThrottlingRoute";

const labels = {
  caller: "Caller",
  passThrough: "No admission check",
  admission: ["Admission ", "boundary"] as const,
  admitted: "Admitted",
  backend: "Backend API",
  rejectPath: "Rejected work",
  requests: (count: number) => `${count} requests`,
};
const { offered } = defaultThrottlingConfig;
const { unprotected, protected: guarded } = simulateThrottling(defaultThrottlingConfig);
const packetCounts = (markup: string) => [...markup.matchAll(/class="throttling-packet-dots">(.*?)<\/g>/g)]
  .map(([, group]) => [...group.matchAll(/<circle\b/g)].length);

describe("throttling route artwork", () => {
  it("sends the entire baseline burst on a direct path with no gateway or rejection branch", () => {
    const markup = renderToStaticMarkup(<ThrottlingRoute labels={labels} offered={offered}
      forwarded={unprotected.forwarded} arrived={false} />);
    expect(markup).toContain('aria-label="Caller: 10 requests. No admission check. Backend API"');
    expect(markup).not.toContain('data-kind="gateway"');
    expect(markup).not.toContain("throttling-reject-track");
    expect(packetCounts(markup)).toEqual([10]);
  });

  it("animates distinct admitted and rejected batches, then shows the rejected work at the stop", () => {
    const props = { labels, offered, forwarded: guarded.forwarded, rejected: guarded.rejection?.count,
      retryAfter: guarded.rejection?.retryAfter };
    const traveling = renderToStaticMarkup(<ThrottlingRoute {...props} arrived={false} />);
    expect(traveling).toContain("Admission boundary. Admitted: 4. Backend API");
    expect(traveling).toContain('<tspan x="150" dy="12">boundary</tspan>');
    expect(packetCounts(traveling)).toEqual([10, 4, 6, 6]);
    expect(traveling).toContain('class="throttling-response-track" data-active="true"');
    expect(traveling).toContain('data-delayed="true" data-rejected="true" data-returning="true"');
    expect(traveling).toContain('class="throttling-response-label" data-arrived="false"');

    const arrived = renderToStaticMarkup(<ThrottlingRoute {...props} arrived />);
    expect(arrived).not.toContain('class="throttling-packets"');
    expect(arrived).toContain("Rejected work: 6 requests · 429");
    expect(arrived).toContain("HTTP 429 · Retry-After: 1");
    expect(packetCounts(arrived)).toEqual([6]);
  });

  it("has no traveling packets or active rejection for an immediate within-capacity result", () => {
    const markup = renderToStaticMarkup(<ThrottlingRoute labels={labels} offered={3}
      forwarded={3} rejected={0} arrived />);
    expect(markup).toContain("Rejected work: 0 requests");
    expect(markup).not.toContain("429");
    expect(markup).not.toContain("Retry-After");
    expect(packetCounts(markup)).toEqual([]);
  });
});
