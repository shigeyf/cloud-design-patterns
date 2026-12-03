export const categories = {
  load: "Load & Messaging",
  async: "Asynchronous Processing",
  integration: "API & Integration",
  data: "Data & Consistency",
  reliability: "Reliability & Placement",
  config: "Configuration & Access",
} as const;

export type DemoKind = "throughput" | "delivery" | "consistency" | "routing" | "reliability" | "access";
export type CatalogEntry = {
  id: string;
  englishTitle: string;
  title: string;
  category: string;
  wave: number;
  kind: DemoKind;
  summary: string;
  control: string;
  without: string;
  withPattern: string;
  services: readonly [string, string, string];
  roles: readonly [string, string, string];
  note: string;
};
