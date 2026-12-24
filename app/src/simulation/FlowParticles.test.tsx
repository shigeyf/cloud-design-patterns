import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FlowParticles, flowPoints, routePath } from "./FlowParticles";

const points = [[10, 20], [30, 20], [30, 60], [70, 60], [70, 90], [100, 90]] as const;

describe("shared flow particles", () => {
  it("uses every point in one SVG path and allows more than four particles", () => {
    const markup = renderToStaticMarkup(<FlowParticles points={points} count={6} tone="good" />);
    expect(routePath(points)).toBe("M10 20 L30 20 L30 60 L70 60 L70 90 L100 90");
    expect(markup.match(/<circle/g)).toHaveLength(6);
    expect(markup.match(/--flow-path:path\(&quot;M10 20 L30 20 L30 60 L70 60 L70 90 L100 90&quot;\)/g)).toHaveLength(6);
    expect(markup).toContain("animation-delay:325ms");
  });

  it("reverses response direction without mutating the shared request route", () => {
    const markup = renderToStaticMarkup(<FlowParticles points={points} direction="response" tone="bad" />);
    expect(flowPoints(points, "response")).toEqual([...points].reverse());
    expect(points[0]).toEqual([10, 20]);
    expect(markup).toContain('data-flow-particle="response"');
    expect(markup).toContain("--x0:100px;--y0:90px");
    expect(markup).toContain("--flow-path:path(&quot;M100 90 L70 90 L70 60 L30 60 L30 20 L10 20&quot;)");
  });

  it("applies explicit delay, stagger, duration and pause independently of direction", () => {
    const markup = renderToStaticMarkup(<FlowParticles points={points} count={2} tone="wait"
      timing={{ delay: 700, stagger: 150, duration: 500 }} paused />);
    expect(markup).toContain("animation-delay:700ms");
    expect(markup).toContain("animation-delay:850ms");
    expect(markup.match(/animation-duration:500ms/g)).toHaveLength(2);
    expect(markup.match(/animation-play-state:paused/g)).toHaveLength(2);
    expect(renderToStaticMarkup(<FlowParticles points={points} count={0} tone="good" />)).toBe("");
    expect(() => renderToStaticMarkup(<FlowParticles points={[[1, 2]]} tone="good" />)).toThrow(RangeError);
  });
});
