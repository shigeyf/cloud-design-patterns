import { expect, it } from "vitest";
import { resolveAnimation } from "./motion";

it.each([
  { stored: null, os: false, expected: true },
  { stored: null, os: true, expected: false },
  { stored: "on", os: true, expected: true },
  { stored: "off", os: false, expected: false },
] as const)("resolves stored=$stored os=$os to $expected", ({ stored, os, expected }) => {
  expect(resolveAnimation(stored, os)).toBe(expected);
});
