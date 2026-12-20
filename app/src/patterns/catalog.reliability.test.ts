import { describe, expect, it } from "vitest";
import type { Architecture } from "../app/architecture";
import { patterns } from ".";

const reliabilityPatternIds = [
  "health-endpoint-monitoring", "leader-election", "scheduler-agent-supervisor", "deployment-stamps",
  "geode", "compute-resource-consolidation", "static-content-hosting",
] as const;

const illustratedServices = (architecture: Architecture | undefined) =>
  architecture?.nodes.filter(({ icon }) => icon).map(({ name, icon }) => ({ name, icon }));

describe("reliability and placement patterns", () => {
  it("are published in the reliability category with bilingual content", () => {
    for (const id of reliabilityPatternIds) {
      const pattern = patterns.find(pattern => pattern.id === id);
      expect(pattern?.category, id).toBe("Reliability & Placement");
      expect(pattern?.english, id).toBeDefined();
      expect(pattern?.references.length, id).toBeGreaterThanOrEqual(2);
      expect(pattern?.english?.references.length, id).toBeGreaterThanOrEqual(2);
    }
  });

  it.each([
    ["health-endpoint-monitoring", ["Application Insights", "Azure App Service", "Azure SQL Database"]],
    ["leader-election", ["Azure Container Apps", "Azure Blob Storage", "Azure Monitor"]],
    ["scheduler-agent-supervisor", ["Azure Functions", "Azure Service Bus", "Azure Container Apps", "Azure Cosmos DB"]],
    ["deployment-stamps", ["Azure Front Door", "Azure API Management", "Azure Cosmos DB", "Azure App Service", "Azure SQL Database"]],
    ["geode", ["Azure Front Door", "Azure App Service", "Azure Cosmos DB"]],
    ["compute-resource-consolidation", ["Azure App Service", "Azure Container Apps", "Azure Monitor"]],
    ["static-content-hosting", ["Azure Front Door", "Azure Blob Storage", "Azure App Service"]],
  ])("labels the expected Azure service icons in both languages for %s", (id, names) => {
    const pattern = patterns.find(pattern => pattern.id === id);
    const services = illustratedServices(pattern?.architecture);
    expect(services?.map(({ name }) => name)).toEqual(names);
    expect(new Set(services?.map(({ icon }) => icon)).size).toBe(names.length);
    expect(illustratedServices(pattern?.english?.architecture)).toEqual(services);
  });

  it("links the Learn pattern page first, in the language of each copy", () => {
    const special: Record<string, string> = { geode: "geodes", "deployment-stamps": "deployment-stamp" };
    for (const id of reliabilityPatternIds) {
      const pattern = patterns.find(pattern => pattern.id === id);
      const path = `azure/architecture/patterns/${special[id] ?? id}`;
      expect(pattern?.english?.references[0].url, id).toBe(`https://learn.microsoft.com/en-us/${path}`);
      if (!special[id]) expect(pattern?.references[0].url, id).toBe(`https://learn.microsoft.com/ja-jp/${path}`);
    }
  });
});
