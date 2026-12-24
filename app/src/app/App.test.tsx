// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { App } from "./App";

let root: Root;
let container: HTMLDivElement;

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  Object.defineProperty(navigator, "languages", { configurable: true, value: ["en-US"] });
  window.matchMedia = vi.fn().mockImplementation(() => ({
    matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn(),
  }));
  window.scrollTo = vi.fn();
  window.history.replaceState(null, "", "#/");
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

async function navigate(hash: string) {
  await act(async () => {
    window.history.pushState(null, "", hash);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
}

it("keeps all 45 catalog entries searchable and preserves search across hash navigation", async () => {
  await act(async () => root.render(<App />));
  expect(container.querySelectorAll(".catalog a")).toHaveLength(45);
  const input = container.querySelector<HTMLInputElement>("#catalog-search")!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")!.set!.call(input, "Sidecar");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect(container.querySelector('a[href="#/patterns/sidecar"]')).not.toBeNull();
  expect(container.querySelectorAll(".catalog a").length).toBeLessThan(45);

  await navigate("#/patterns/sidecar");
  expect(container.querySelector("h1")?.textContent).toBe("Sidecar");
  await vi.waitFor(() => expect(container.querySelector(".sidecar-demo")).not.toBeNull());
  await navigate("#/");
  expect(container.querySelector<HTMLInputElement>("#catalog-search")?.value).toBe("Sidecar");
});

it("supports direct links and switching language without reloading the demo", async () => {
  window.history.replaceState(null, "", "#/patterns/retry");
  await act(async () => root.render(<App />));
  expect(container.querySelector("h1")?.textContent).toBe("Retry");
  await vi.waitFor(() => expect(container.querySelector(".retry-demo")).not.toBeNull());
  const demo = container.querySelector(".retry-demo");

  await act(async () => container.querySelector<HTMLButtonElement>('[aria-label="Language"]')?.dispatchEvent(
    new MouseEvent("pointerdown", { bubbles: true, button: 0 }),
  ));
  const japanese = [...document.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]')].find(button => button.textContent?.includes("日本語"));
  expect(japanese).toBeDefined();
  await act(async () => japanese?.click());
  expect(container.querySelector("h1")?.textContent).toBe("再試行");
  expect(container.querySelector(".retry-demo")).toBe(demo);
});
