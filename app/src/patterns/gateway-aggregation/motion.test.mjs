import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("does not let device motion preferences override the app's enabled animation", () => {
  const styles = readFileSync(new URL("./demo.css", import.meta.url), "utf8");
  expect(styles).toMatch(/\.motion-enabled\s+\.gateway-aggregation-trip\s*\{[^}]*animation:/);
  expect(styles).not.toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[^}]*gateway-aggregation-(trip|static)/);
});

it("keeps shared particles explicitly controlled by the app preference", () => {
  const styles = readFileSync(new URL("../../simulation/flow-particles.css", import.meta.url), "utf8");
  expect(styles).toMatch(/\.motion-disabled\s+\.particle\[data-flow-particle\]\s*\{[^}]*display:\s*none;[^}]*animation:\s*none/);
  expect(styles).toMatch(/offset-path:\s*var\(--flow-path\)/);
  expect(styles).not.toContain("@media");
});
