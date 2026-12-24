import { describe, expect, it } from "vitest";
import type { Architecture } from "../app/architecture";
import { homeGroups, patterns, resiliencePatterns } from ".";

const catalogBaseline = [
  "Ambassador", "Anti-Corruption Layer", "Asynchronous Request-Reply", "Backends for Frontends",
  "Bulkhead", "Cache-Aside", "Choreography", "Circuit Breaker", "Claim Check",
  "Compensating Transaction", "Competing Consumers", "Compute Resource Consolidation", "CQRS",
  "Deployment Stamps", "Edge Workload Configuration", "Event Sourcing", "External Configuration Store",
  "Federated Identity", "Gatekeeper", "Gateway Aggregation", "Gateway Offloading", "Gateway Routing",
  "Geode", "Health Endpoint Monitoring", "Index Table", "Leader Election", "Materialized View",
  "Messaging Bridge", "Pipes and Filters", "Priority Queue", "Publisher-Subscriber", "Quarantine",
  "Queue-Based Load Leveling", "Rate Limiting", "Retry", "Saga", "Scheduler Agent Supervisor",
  "Sequential Convoy", "Sharding", "Sidecar", "Static Content Hosting", "Strangler Fig", "Throttling",
  "Valet Key",
] as const;

it("lists only the six featured resilience patterns on the home page, alphabetized by English title", () => {
  expect(resiliencePatterns.map(({ id }) => id)).toEqual([
    "bulkhead", "circuit-breaker", "queue-based-load-leveling", "rate-limiting", "retry", "throttling",
  ]);
});

it("lists every pattern on the home page exactly once, alphabetized within each group", () => {
  for (const { id, patterns: members } of homeGroups) {
    const titles = members.map(({ englishTitle }) => englishTitle);
    expect(titles, id).toEqual([...titles].sort((left, right) => left.localeCompare(right, "en")));
  }
  const ids = homeGroups.flatMap(({ patterns: members }) => members.map(({ id }) => id));
  expect(new Set(ids).size).toBe(ids.length);
  expect(new Set(ids)).toEqual(new Set(patterns.map(({ id }) => id)));
});

describe("full catalog", () => {
  it("keeps every pattern in the existing catalog exactly once", () => {
    const names = patterns.map(pattern => pattern.englishTitle);
    expect(new Set(names).size).toBe(45);
    expect(names).toEqual(expect.arrayContaining([...catalogBaseline, "Transactional Outbox"]));
    expect(names).toHaveLength(45);
  });

  it("loads a component for each of the 45 registered demos on demand", async () => {
    const demos = await Promise.all(patterns.map(pattern => pattern.loadDemo()));
    expect(demos).toHaveLength(45);
    expect(demos.every(demo => typeof demo === "function")).toBe(true);
  });

  it("has unique stable IDs, content, references and Azure roles for every entry", () => {
    expect(new Set(patterns.map(pattern => pattern.id)).size).toBe(45);
    for (const pattern of patterns) {
      expect(pattern.id).toMatch(/^[a-z0-9-]+$/);
      expect(pattern.title.length).toBeGreaterThanOrEqual(2);
      expect(pattern.summary.length).toBeGreaterThan(10);
      expect(pattern.objectives.length).toBeGreaterThanOrEqual(2);
      expect(pattern.architecture.nodes.length).toBeGreaterThanOrEqual(3);
      expect(pattern.architecture.nodes.every(node => node.name && node.role)).toBe(true);
      expect(pattern.references.some(reference => reference.url.startsWith("https://learn.microsoft.com"))).toBe(true);
      expect(pattern.architecture.nodes.slice(1).every(node => node.via)).toBe(true);
      expect(pattern.notes.length).toBeGreaterThan(0);
    }
  });

  it.each([
    ["rate-limiting", "rate-limiting-pattern", "ja-jp"],
    ["geode", "geodes", "en-us"],
    ["deployment-stamps", "deployment-stamp", "en-us"],
  ])("links %s to the official pattern path", (id, path, locale) => {
    expect(patterns.find(pattern => pattern.id === id)?.references[0].url)
      .toBe(`https://learn.microsoft.com/${locale}/azure/architecture/patterns/${path}`);
  });

  it("uses the official English rate-limiting path when viewing the translated lesson", () => {
    expect(patterns.find(pattern => pattern.id === "rate-limiting")?.english?.references[0].url)
      .toBe("https://learn.microsoft.com/en-us/azure/architecture/patterns/rate-limiting-pattern");
  });

  it.each([
    ["bulkhead", ["Azure App Service", "Azure Container Apps", "Azure SQL Database"]],
    ["circuit-breaker", ["Azure API Management", "Azure App Service"]],
    ["queue-based-load-leveling", ["Azure App Service", "Azure Service Bus", "Azure Functions", "Azure SQL Database"]],
    ["rate-limiting", ["Azure Service Bus", "Azure Functions"]],
    ["retry", ["Azure API Management", "Azure App Service"]],
    ["throttling", ["Azure App Service", "Azure SQL Database"]],
  ])("labels the expected Azure service icons in both languages for %s", (id, names) => {
    const pattern = resiliencePatterns.find(pattern => pattern.id === id);
    const illustratedServices = (architecture: Architecture | undefined) =>
      architecture?.nodes.filter(({ icon }) => icon).map(({ name, icon }) => ({ name, icon }));
    const services = illustratedServices(pattern?.architecture);
    expect(services?.map(({ name }) => name)).toEqual(names);
    expect(new Set(services?.map(({ icon }) => icon)).size).toBe(names.length);
    expect(illustratedServices(pattern?.english?.architecture)).toEqual(services);
  });

  it("matches each implementation wave and leaves no hidden conditional registration", () => {
    expect(patterns.filter(pattern => pattern.wave === 0)).toHaveLength(2);
    expect([1, 2, 3, 4, 5, 6].map(wave => patterns.filter(pattern => pattern.wave === wave).length))
      .toEqual([6, 7, 8, 8, 8, 6]);
    expect(patterns.filter(pattern => pattern.wave >= 1 && pattern.wave <= 6)).toHaveLength(43);
  });
});
