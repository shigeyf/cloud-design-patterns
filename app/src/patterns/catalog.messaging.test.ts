import { describe, expect, it } from "vitest";
import type { Architecture } from "../app/architecture";
import { patterns } from ".";

const expectedServices = [
  ["competing-consumers", ["Azure Service Bus", "Azure Functions", "Azure SQL Database"]],
  ["publisher-subscriber", ["Azure Service Bus", "Azure Functions", "Azure Logic Apps"]],
  ["asynchronous-request-reply", ["Azure API Management", "Azure Service Bus", "Azure Container Apps", "Azure Cosmos DB"]],
  ["claim-check", ["Azure App Service", "Azure Blob Storage", "Azure Service Bus", "Azure Functions"]],
  ["priority-queue", ["Azure Service Bus", "Azure Functions", "Application Insights"]],
  ["pipes-and-filters", ["Azure Service Bus", "Azure Functions", "Azure Blob Storage"]],
  ["sequential-convoy", ["Azure Service Bus", "Azure Functions", "Azure Cosmos DB"]],
  ["choreography", ["Azure Service Bus", "Azure Functions", "Application Insights"]],
  ["messaging-bridge", ["Azure Functions", "Azure Service Bus", "Azure App Service"]],
] as const;

describe("messaging pattern catalog", () => {
  it.each(expectedServices)("registers %s under Asynchronous Processing with complete content", (id) => {
    const pattern = patterns.find(candidate => candidate.id === id);
    expect(pattern, id).toBeDefined();
    expect(pattern?.category).toBe("Asynchronous Processing");
    expect(pattern?.objectives.length).toBeGreaterThanOrEqual(2);
    expect(pattern?.architecture.nodes.length).toBeGreaterThanOrEqual(3);
    expect(pattern?.architecture.nodes.slice(1).every(node => node.via)).toBe(true);
    expect(pattern?.references[0].url).toMatch(/^https:\/\/learn\.microsoft\.com\/ja-jp\//);
    expect(pattern?.english?.references[0].url).toMatch(/^https:\/\/learn\.microsoft\.com\/en-us\//);
    expect(pattern?.notes.length).toBeGreaterThan(0);
    expect(pattern?.english?.notes.length).toBe(pattern?.notes.length);
  });

  it.each(expectedServices)("labels the expected Azure service icons in both languages for %s", (id, names) => {
    const pattern = patterns.find(candidate => candidate.id === id);
    const illustratedServices = (architecture: Architecture | undefined) =>
      architecture?.nodes.filter(({ icon }) => icon).map(({ name, icon }) => ({ name, icon }));
    const services = illustratedServices(pattern?.architecture);
    expect(services?.map(({ name }) => name)).toEqual(names);
    expect(new Set(services?.map(({ icon }) => icon)).size).toBe(names.length);
    expect(illustratedServices(pattern?.english?.architecture)).toEqual(services);
  });
});
