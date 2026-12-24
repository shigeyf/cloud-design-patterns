import { expect, it } from "vitest";
import { resolveAnimation } from "./motion";

it.each([
  { stored: null, os: false, enabled: true, overridingOs: false },
  { stored: null, os: true, enabled: true, overridingOs: true },
  { stored: "on", os: true, enabled: true, overridingOs: true },
  { stored: "off", os: false, enabled: false, overridingOs: false },
  { stored: "off", os: true, enabled: false, overridingOs: false },
] as const)("resolves stored=$stored os=$os to enabled=$enabled", ({ stored, os, enabled, overridingOs }) => {
  expect(resolveAnimation(stored, os)).toEqual({ enabled, overridingOs });
});
