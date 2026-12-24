import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { copy } from "./copy";
import { IdentityScene, identityRoute } from "./IdentityScene";
import { replay } from "./model";

describe("identity scene routes", () => {
  const states = replay({ scenario: "offboard", apps: 2 }, 6);

  it("uses the provider for a fresh sign-in but not for a still-valid token", () => {
    expect(identityRoute(true, states[1].last, states[1].with).map(hop => [hop.from, hop.to])).toEqual([
      ["user", "idp"], ["idp", "user"], ["user", "app"], ["app", "user"],
    ]);
    expect(identityRoute(true, states[4].last, states[4].with).map(hop => [hop.from, hop.to])).toEqual([
      ["user", "app"], ["app", "user"],
    ]);
  });

  it("shows failed app access and provider renewal after expiry, but no traffic for administrative events", () => {
    expect(identityRoute(true, states[6].last, states[6].with).map(hop => [hop.from, hop.to, hop.denied])).toEqual([
      ["user", "app", undefined], ["app", "user", true], ["user", "idp", undefined], ["idp", "user", true],
    ]);
    expect(identityRoute(false, states[4].last, states[4].without).at(-1)?.denied).toBe(true);
    expect(identityRoute(false, states[6].last, states[6].without).at(-1)?.denied).toBe(false);
    expect(identityRoute(true, states[3].last, states[3].with)).toEqual([]);
    expect(identityRoute(true, states[5].last, states[5].with)).toEqual([]);
  });

  it("keeps the active route and localized devices visible without animated packets", () => {
    const state = states[2];
    const props = { federated: true, event: state.last, lane: state.with, step: state.step, text: copy.ja };
    const animated = renderToStaticMarkup(<IdentityScene {...props} reducedMotion={false} />);
    const still = renderToStaticMarkup(<IdentityScene {...props} reducedMotion />);
    expect(animated.match(/class="fi-packet"/g)).toHaveLength(4);
    expect(still.includes('class="fi-packet"')).toBe(false);
    expect(still).toContain("fi-rail-active");
    expect(still).toContain("アプリ B");
    expect(still).toContain('data-target="true"');
  });
});
