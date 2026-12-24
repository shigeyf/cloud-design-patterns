import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("does not let device motion preferences override the app's enabled animation", () => {
  const styles = readFileSync(new URL("./demo.css", import.meta.url), "utf8");
  expect(styles).toMatch(/\.motion-enabled\s+\.gateway-aggregation-trip\s*\{[^}]*animation:/);
  expect(styles).not.toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[^}]*gateway-aggregation-(trip|static)/);
});
