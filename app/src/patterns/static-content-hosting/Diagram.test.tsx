import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { hostingCopy } from "./copy";
import { Diagram } from "./Diagram";
import { defaultHostingConfig, hostingModel } from "./model";
import type { HostingConfig, HostingState, Path } from "./model";

function states(config: HostingConfig, steps: number) {
  const result = [hostingModel.initial(config)];
  for (let i = 0; i < steps; i++) result.push(hostingModel.advance(result[i], config));
  return result;
}

function scene(state: HostingState, path: Path = "offloaded") {
  return renderToStaticMarkup(<Diagram path={path} lane={state[path]} state={state} ttl={5} text={hostingCopy.en} />);
}

function route(markup: string, name: string) {
  return markup.split(`data-route="${name}"`)[1].split('data-route="')[0];
}

describe("hosting visualization", () => {
  it("shows the topology and empty cache without traffic before the first step", () => {
    const [initial] = states(defaultHostingConfig, 0);
    const markup = scene(initial);
    expect(markup).toContain("Cache: empty");
    expect(markup).toContain('data-kind="gateway"');
    expect(markup).not.toContain('data-packet=');
  });

  it("sends requests and responses to the origin only on a cache miss", () => {
    const [, cold, hit] = states(defaultHostingConfig, 2);
    for (const packet of ['data-packet="request"', 'data-packet="response"']) {
      expect(route(scene(cold), "edge-origin")).toContain(packet);
      expect(route(scene(hit), "edge-origin")).not.toContain(packet);
      expect(route(scene(hit), "static-edge")).toContain(packet);
      expect(route(scene(hit), "dynamic-app")).toContain(packet);
    }
  });

  it("marks stale edge responses and overloaded app routes without inventing origin traffic", () => {
    const config = { ...defaultHostingConfig, scenario: "unversioned" as const };
    const stale = states(config, 3)[3];
    const offloaded = scene(stale);
    expect(route(offloaded, "static-edge")).toContain('data-tone="bad"');
    expect(route(offloaded, "edge-origin")).not.toContain('data-packet=');
    expect(offloaded).toContain("Origin v2");
    expect(offloaded).toContain("v1 · 2/5 steps");
    const direct = scene(stale, "direct");
    expect(route(direct, "static-app")).toContain('data-tone="wait"');
    expect(route(direct, "dynamic-app")).toContain('data-tone="wait"');
    expect(direct).toContain("Queued 12");
  });
});
