import { describe, expect, it } from "vitest";
import type { Architecture } from "../app/architecture";
import { edgeWorkloadConfigurationPattern } from "./edge-workload-configuration";
import { externalConfigurationStorePattern } from "./external-configuration-store";
import { federatedIdentityPattern } from "./federated-identity";
import { gatekeeperPattern } from "./gatekeeper";
import { quarantinePattern } from "./quarantine";
import { valetKeyPattern } from "./valet-key";

const patterns = [
  externalConfigurationStorePattern, edgeWorkloadConfigurationPattern, gatekeeperPattern,
  valetKeyPattern, federatedIdentityPattern, quarantinePattern,
];

const configurationGroup = [
  ["external-configuration-store", ["Azure App Configuration", "Azure App Service", "Azure Key Vault"]],
  ["edge-workload-configuration", ["Azure Cosmos DB", "Azure IoT Hub", "Azure IoT Edge"]],
  ["gatekeeper", ["Azure Application Gateway", "Azure API Management", "Azure App Service"]],
  ["valet-key", ["Microsoft Entra ID", "Azure App Service", "Azure Blob Storage"]],
  ["federated-identity", ["Microsoft Entra ID", "Azure API Management", "Azure App Service"]],
  ["quarantine", ["Azure Blob Storage", "Microsoft Defender for Cloud", "Azure Container Registry"]],
] as const;

const illustratedServices = (architecture: Architecture | undefined) =>
  architecture?.nodes.filter(({ icon }) => icon).map(({ name, icon }) => ({ name, icon }));

describe("Configuration & Access group", () => {
  it.each(configurationGroup)("labels the expected Azure service icons in both languages for %s", (id, names) => {
    const pattern = patterns.find(pattern => pattern.id === id);
    const services = illustratedServices(pattern?.architecture);
    expect(pattern?.category).toBe("Configuration & Access");
    expect(services?.map(({ name }) => name)).toEqual(names);
    expect(new Set(services?.map(({ icon }) => icon)).size).toBe(names.length);
    expect(illustratedServices(pattern?.english?.architecture)).toEqual(services);
  });

  it.each(configurationGroup)("links %s to its Microsoft Learn pattern page in both languages", id => {
    const pattern = patterns.find(pattern => pattern.id === id);
    expect(pattern?.references[0].url).toBe(`https://learn.microsoft.com/ja-jp/azure/architecture/patterns/${id}`);
    expect(pattern?.english?.references[0].url).toBe(`https://learn.microsoft.com/en-us/azure/architecture/patterns/${id}`);
  });

  it("declares the group as stepped demos with bilingual notes of the same length", () => {
    for (const pattern of patterns) {
      expect(pattern.model, pattern.id).toBe("stepped");
      expect(pattern.english?.notes, pattern.id).toHaveLength(pattern.notes.length);
      expect(pattern.english?.references, pattern.id).toHaveLength(pattern.references.length);
    }
  });
});
