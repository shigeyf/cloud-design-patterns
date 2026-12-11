import { describe, expect, it } from "vitest";
import type { Architecture } from "../app/architecture";
import { patterns } from ".";

const dataPatternIds = [
  "cache-aside", "cqrs", "event-sourcing", "materialized-view", "index-table",
  "sharding", "saga", "compensating-transaction", "transactional-outbox",
] as const;

const illustratedServices = (architecture: Architecture | undefined) =>
  architecture?.nodes.filter(({ icon }) => icon).map(({ name, icon }) => ({ name, icon }));

describe("data and consistency patterns", () => {
  it("are published in the data category with bilingual content", () => {
    for (const id of dataPatternIds) {
      const pattern = patterns.find(pattern => pattern.id === id);
      expect(pattern?.category, id).toBe("Data & Consistency");
      expect(pattern?.english, id).toBeDefined();
      expect(pattern?.english?.references.length, id).toBeGreaterThanOrEqual(2);
    }
  });

  it.each([
    ["cache-aside", ["Azure App Service", "Azure Managed Redis", "Azure SQL Database"]],
    ["cqrs", ["Azure App Service", "Azure SQL Database", "Azure Cosmos DB"]],
    ["event-sourcing", ["Azure Functions", "Azure Cosmos DB", "Azure Event Hubs"]],
    ["materialized-view", ["Azure Cosmos DB", "Azure Functions", "Azure SQL Database"]],
    ["index-table", ["Azure App Service", "Azure Cosmos DB", "Azure Functions"]],
    ["sharding", ["Azure App Service", "Azure Cosmos DB", "Azure SQL Database"]],
    ["saga", ["Azure Logic Apps", "Azure Service Bus", "Azure App Service"]],
    ["compensating-transaction", ["Azure Container Apps", "Azure Service Bus", "Azure Cosmos DB"]],
    ["transactional-outbox", ["Azure Cosmos DB", "Azure Functions", "Azure Service Bus"]],
  ])("labels the expected Azure service icons in both languages for %s", (id, names) => {
    const pattern = patterns.find(pattern => pattern.id === id);
    const services = illustratedServices(pattern?.architecture);
    expect(services?.map(({ name }) => name)).toEqual(names);
    expect(new Set(services?.map(({ icon }) => icon)).size).toBe(names.length);
    expect(illustratedServices(pattern?.english?.architecture)).toEqual(services);
  });

  it("links the transactional outbox to the Cosmos DB guide in both languages", () => {
    const pattern = patterns.find(pattern => pattern.id === "transactional-outbox");
    const path = "azure/architecture/databases/guide/transactional-out-box-cosmos";
    expect(pattern?.references[0].url).toBe(`https://learn.microsoft.com/ja-jp/${path}`);
    expect(pattern?.english?.references[0].url).toBe(`https://learn.microsoft.com/en-us/${path}`);
  });
});
