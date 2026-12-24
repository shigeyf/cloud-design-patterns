import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CompensationScene, trafficFor } from "./CompensationScene";
import { compensationModel, defaultCompensationConfig } from "./model";
import type { CompensationConfig } from "./model";

function flightUndo(config: CompensationConfig) {
  let state = compensationModel.initial(config);
  while (state.safe.last?.kind !== "undo" || state.safe.last.step !== "flight") {
    state = compensationModel.advance(state, config);
  }
  return state;
}

describe("compensation scene traffic", () => {
  it("shows no packets initially or after a lane has stopped", () => {
    const config = defaultCompensationConfig;
    expect(trafficFor(null, config)).toBeNull();
    expect(trafficFor({ kind: "idle" }, config)).toBeNull();
    expect(trafficFor({ kind: "forward", step: "car", ok: false }, config)).toBe("failure");
  });

  it("distinguishes a lost request from an applied cancellation with a lost reply", () => {
    const rejected = flightUndo(defaultCompensationConfig);
    const lostConfig = { ...defaultCompensationConfig, fault: "lost" as const };
    const lost = flightUndo(lostConfig);
    expect(trafficFor(rejected.safe.last, defaultCompensationConfig)).toBe("request-lost");
    expect(trafficFor(lost.safe.last, lostConfig)).toBe("reply-lost");
    expect(lost.safe.items.flight.status).toBe("cancelled");
    const render = (state: typeof lost, config: CompensationConfig, reducedMotion = false) =>
      renderToStaticMarkup(<CompensationScene state={state.safe} step={state.step} config={config} reducedMotion={reducedMotion} />);
    expect(render(rejected, defaultCompensationConfig)).toContain('H 215');
    expect(render(rejected, defaultCompensationConfig)).not.toContain("ct-response-moving");
    expect(render(lost, lostConfig)).toContain('M 270 65 H 215');
    expect(render(lost, lostConfig)).toContain("ct-response-moving ct-success");
    expect(render(lost, lostConfig, true)).not.toContain("offset-path");
  });

  it("shows a successful response on an idempotent retry", () => {
    const config = { ...defaultCompensationConfig, fault: "lost" as const, failures: 1 };
    const first = flightUndo(config);
    const second = compensationModel.advance(first, config);
    expect(second.safe.last).toMatchObject({ kind: "undo", duplicate: true, result: "done" });
    expect(trafficFor(second.safe.last, config)).toBe("success");
  });
});
