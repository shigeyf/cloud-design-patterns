import { describe, expect, it } from "vitest";
import type { Architecture } from "../app/architecture";
import { ambassadorPattern } from "./ambassador";
import { antiCorruptionLayerPattern } from "./anti-corruption-layer";
import { backendsForFrontendsPattern } from "./backends-for-frontends";
import { gatewayAggregationPattern } from "./gateway-aggregation";
import { gatewayOffloadingPattern } from "./gateway-offloading";
import { gatewayRoutingPattern } from "./gateway-routing";
import { sidecarPattern } from "./sidecar";
import { stranglerFigPattern } from "./strangler-fig";

const patterns = [
  gatewayRoutingPattern, gatewayAggregationPattern, gatewayOffloadingPattern, backendsForFrontendsPattern,
  ambassadorPattern, sidecarPattern, antiCorruptionLayerPattern, stranglerFigPattern,
];

const gatewayGroup = [
  ["gateway-routing", ["Azure Application Gateway", "Azure App Service"]],
  ["gateway-aggregation", ["Azure API Management", "Azure Container Apps"]],
  ["gateway-offloading", ["Azure API Management", "Azure App Service"]],
  ["backends-for-frontends", ["Azure API Management", "Azure Functions", "Azure Container Apps"]],
  ["ambassador", ["Azure Container Apps", "Azure App Service", "Azure Monitor"]],
  ["sidecar", ["Azure Container Apps", "Azure Monitor"]],
  ["anti-corruption-layer", ["Azure Container Apps", "Azure Functions"]],
  ["strangler-fig", ["Azure Front Door", "Azure Container Apps"]],
] as const;

const illustratedServices = (architecture: Architecture | undefined) =>
  architecture?.nodes.filter(({ icon }) => icon).map(({ name, icon }) => ({ name, icon }));

describe("API & Integration gateway group", () => {
  it.each(gatewayGroup)("labels the expected Azure service icons in both languages for %s", (id, names) => {
    const pattern = patterns.find(pattern => pattern.id === id);
    const services = illustratedServices(pattern?.architecture);
    expect(pattern?.category).toBe("API & Integration");
    expect(services?.map(({ name }) => name)).toEqual(names);
    expect(new Set(services?.map(({ icon }) => icon)).size).toBe(names.length);
    expect(illustratedServices(pattern?.english?.architecture)).toEqual(services);
  });

  it.each(gatewayGroup)("links %s to its Microsoft Learn pattern page in both languages", id => {
    const pattern = patterns.find(pattern => pattern.id === id);
    expect(pattern?.references[0].url).toBe(`https://learn.microsoft.com/ja-jp/azure/architecture/patterns/${id}`);
    expect(pattern?.english?.references[0].url).toBe(`https://learn.microsoft.com/en-us/azure/architecture/patterns/${id}`);
  });
});
