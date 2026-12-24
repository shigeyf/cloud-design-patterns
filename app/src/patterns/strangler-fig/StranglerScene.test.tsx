import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { copy } from "./copy";
import { defaultStranglerConfig, evaluateLane } from "./model";
import { StranglerScene } from "./StranglerScene";

function render(step: number, facade: boolean) {
  return renderToStaticMarkup(<StranglerScene facade={facade}
    outcome={evaluateLane(defaultStranglerConfig, step, facade)} text={copy.en} />);
}

describe("strangler migration scene", () => {
  it("only sends traffic to active destinations before and after a big-bang cutover", () => {
    const before = render(0, false);
    expect(before).toContain('data-route="legacy" data-active="true"');
    expect(before).toContain('data-route="new" data-active="false"');
    expect(before).toContain('data-slice="catalog" data-route="legacy"');
    const cutover = render(4, false);
    expect(cutover).toContain('data-route="legacy" data-active="false"');
    expect(cutover).toContain('data-slice="checkout" data-route="new" data-state="defective"');
    expect(cutover).toContain('data-result="failure"');
    expect(render(5, false)).not.toContain('data-result="failure"');
  });

  it("routes only the defective feature back after a facade rollback", () => {
    const defect = render(3, true);
    expect(defect).toContain('data-slice="checkout" data-route="new" data-state="defective"');
    const reverted = render(4, true);
    expect(reverted).toContain('data-slice="checkout" data-route="legacy" data-state="rolledBack"');
    expect(reverted).toContain('data-slice="catalog" data-route="new" data-state="live"');
    expect(reverted).toContain('data-route="legacy" data-active="true"');
    expect(reverted).toContain('data-route="new" data-active="true"');
    expect(reverted).not.toContain('data-result="failure"');
  });
});
