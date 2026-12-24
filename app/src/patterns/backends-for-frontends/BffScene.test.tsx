import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BffScene } from "./BffScene";
import { bffCopy } from "./copy";
import { bffModel } from "./model";
import type { BffConfig, BffState } from "./model";

function advance(config: BffConfig, count: number) {
  let state = bffModel.initial(config);
  for (let i = 0; i < count; i++) state = bffModel.advance(state, config);
  return state;
}

function scene(state: BffState, shared = false, reducedMotion = false) {
  return renderToStaticMarkup(<BffScene state={state} shared={shared} lane={shared ? state.shared : state.bff}
    text={bffCopy.en} reducedMotion={reducedMotion} />);
}

describe("BFF traffic scene", () => {
  it("routes each client through its own BFF or a single shared API", () => {
    const state = advance({ scenario: "needs" }, 2);
    const bff = scene(state);
    const shared = scene(state, true);
    expect(bff).toContain('M 96 202 L 192 202');
    expect(shared).toContain('M 96 202 L 192 142');
    expect(bff.match(/data-kind="gateway"/g)).toHaveLength(2);
    expect(shared.match(/data-kind="gateway"/g)).toHaveLength(1);
    expect(bff.match(/data-active="true"/g)).toHaveLength(1);
    expect(bff.match(/class="bff-packet"/g)).toHaveLength(4);
    expect(bff.match(/data-response="true"/g)).toHaveLength(2);
  });

  it("shows a failed format only on the shared mobile response", () => {
    const state = advance({ scenario: "web-change" }, 4);
    expect(scene(state, true).match(/data-failed="true"/g)).toHaveLength(1);
    expect(scene(state)).not.toContain('data-failed="true"');
  });

  it("does not depict change work as network traffic, or emit motion when opted out", () => {
    const changed = advance({ scenario: "web-change" }, 1);
    expect(scene(changed)).not.toContain('class="bff-packet"');
    expect(scene(changed)).toContain('data-state="wait"');
    expect(scene(advance({ scenario: "needs" }, 1), false, true)).not.toContain('class="bff-packet"');
  });
});
