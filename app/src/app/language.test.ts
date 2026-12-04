import { expect, it } from "vitest";
import { resolveLanguage } from "./language";

it.each([
  { preferences: ["en-GB", "ja-JP"], expected: "en" },
  { preferences: ["ja-JP", "en-US"], expected: "ja" },
  { preferences: ["fr-FR", "EN-us"], expected: "en" },
  { preferences: ["fr-FR"], expected: "ja" },
  { preferences: [], expected: "ja" },
])("resolves $preferences to $expected", ({ preferences, expected }) => {
  expect(resolveLanguage(preferences)).toBe(expected);
});
