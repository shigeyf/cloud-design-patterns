import { describe, expect, it } from "vitest";
import type { ConceptModel } from "./ConceptDemo";

describe("pattern-owned concept models", () => {
  // Patterns that have a dedicated demo no longer export a concept model.
  const allModules = import.meta.glob<{ model?: ConceptModel }>("./*/Demo.tsx", { eager: true });
  const modules = Object.fromEntries(
    Object.entries(allModules).filter((entry): entry is [string, { model: ConceptModel }] => entry[1].model !== undefined),
  );

  it("keeps each pattern's counts finite, integral, and reactive", () => {
    const inertEvents: string[] = [];
    for (const [path, module] of Object.entries(modules)) {
      for (let control = 1; control <= 10; control++) {
        for (const changed of [false, true]) {
          const result = module.model(control, changed);
          expect(result.stages).toHaveLength(3);
          expect(result.observation.length).toBeGreaterThan(10);
          expect(result.metrics).toHaveLength(2);
          for (const reading of result.metrics) {
            expect(Number.isInteger(reading.before)).toBe(true);
            expect(Number.isInteger(reading.after)).toBe(true);
            expect(reading.before).toBeGreaterThanOrEqual(0);
            expect(reading.after).toBeGreaterThanOrEqual(0);
          }
        }
      }
      expect(module.model(1, true), path).not.toEqual(module.model(10, true));
      if (module.model(5, false).metrics.every((metric, index) =>
        metric.before === module.model(5, true).metrics[index].before &&
        metric.after === module.model(5, true).metrics[index].after)) {
        inertEvents.push(path);
      }
    }
    expect(inertEvents).toEqual([]);
  });
});
