// @vitest-environment jsdom
import { act } from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DemoLoader } from "./DemoLoader";
import type { DemoComponent } from "./pattern";

let root: Root;
let container: HTMLDivElement;

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

async function render(element: ReactNode) {
  await act(async () => root.render(element));
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => { resolve = done; });
  return { promise, resolve };
}

const Demo: DemoComponent = ({ language, reducedMotion }) => <div>Loaded {language} {String(reducedMotion)}</div>;

describe("demo loading", () => {
  it("shows localized loading then resolves the demo without remounting on language or motion changes", async () => {
    const pending = deferred<DemoComponent>();
    const loadDemo = vi.fn(() => pending.promise);
    await render(<DemoLoader pattern={{ loadDemo }} language="ja" reducedMotion={false} />);
    expect(container.querySelector('[role="status"]')?.textContent).toContain("読み込んでいます");
    expect(loadDemo).toHaveBeenCalledTimes(1);

    await act(async () => pending.resolve(Demo));
    expect(container.textContent).toContain("Loaded ja false");
    await render(<DemoLoader pattern={{ loadDemo }} language="en" reducedMotion />);
    expect(container.textContent).toContain("Loaded en true");
    expect(loadDemo).toHaveBeenCalledTimes(1);
  });

  it("shows an error and retries the same demo with a new lazy instance", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const loadDemo = vi.fn<() => Promise<DemoComponent>>()
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValueOnce(Demo);
    await render(<DemoLoader pattern={{ loadDemo }} language="en" reducedMotion={false} />);
    expect(container.querySelector('[role="alert"]')?.textContent).toContain("could not be loaded");
    await act(async () => container.querySelector("button")?.click());
    expect(loadDemo).toHaveBeenCalledTimes(2);
    expect(container.textContent).toContain("Loaded en false");
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });

  it("reloads after a repeated failed import to clear the browser module cache", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const loadDemo = vi.fn<() => Promise<DemoComponent>>().mockRejectedValue(new Error("network"));
    const reload = vi.fn();
    await render(<DemoLoader pattern={{ loadDemo }} language="ja" reducedMotion={false} reload={reload} />);
    expect(container.querySelector("button")?.textContent).toBe("再試行");
    await act(async () => container.querySelector("button")?.click());
    expect(loadDemo).toHaveBeenCalledTimes(2);
    expect(reload).not.toHaveBeenCalled();
    await act(async () => container.querySelector("button")?.click());
    expect(reload).toHaveBeenCalledOnce();
  });
});
