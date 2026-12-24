import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { copy } from "./copy";
import { GatekeeperScene } from "./GatekeeperScene";
import type { Outcome, Request } from "./model";

function scene(request: Request, outcome: Outcome, options: { gated?: boolean; reachable?: boolean; reducedMotion?: boolean } = {}) {
  return renderToStaticMarkup(<GatekeeperScene gated={options.gated ?? true} reachable={options.reachable ?? false}
    request={request} outcome={outcome} step={1} reducedMotion={options.reducedMotion ?? false} text={copy.en} />);
}

const packets = (markup: string, type: string) => (markup.match(new RegExp(`class="gk-packet gk-packet-${type}"`, "g")) ?? []).length;

describe("gatekeeper scene routes", () => {
  it("sends a valid request through the gate and returns a response from the backend", () => {
    const markup = scene({ kind: "valid", route: "gateway" }, "served");
    expect(packets(markup, "request")).toBe(2);
    expect(packets(markup, "response")).toBe(2);
    expect(packets(markup, "bypass")).toBe(0);
    expect(markup).toContain('data-kind="gateway"');
  });

  it("returns rejected requests at the gate without sending them to the backend", () => {
    const markup = scene({ kind: "badToken", route: "gateway" }, "rejected");
    expect(packets(markup, "request")).toBe(1);
    expect(packets(markup, "response")).toBe(1);
    expect(markup).toContain('data-kind="gateway" data-state="wait"');
  });

  it("depicts a direct bypass stopping at the private boundary or reaching a public backend", () => {
    const request = { kind: "injection", route: "direct" } as const;
    const blocked = scene(request, "blocked");
    expect(packets(blocked, "bypass")).toBe(1);
    expect(packets(blocked, "response")).toBe(1);
    expect(blocked).toContain("gk-boundary private");
    const exposed = scene(request, "exposed", { reachable: true });
    expect(packets(exposed, "bypass")).toBe(2);
    expect(packets(exposed, "response")).toBe(2);
    expect(exposed).toContain("gk-boundary public");
    expect(exposed).toContain('data-kind="server" data-state="bad"');
  });

  it("shows unknown attacks passing the gate and respects motion opt-out", () => {
    const request = { kind: "novel", route: "gateway" } as const;
    expect(packets(scene(request, "exposed"), "request")).toBe(2);
    expect(scene(request, "exposed", { reducedMotion: true }).includes('class="gk-packet ')).toBe(false);
    const baseline = scene(request, "exposed", { gated: false, reachable: true });
    expect(packets(baseline, "request")).toBe(1);
    expect(packets(baseline, "response")).toBe(1);
    expect(baseline.includes('data-kind="gateway"')).toBe(false);
  });
});
