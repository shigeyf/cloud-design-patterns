import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PipesDiagram } from "./PipesDiagram";
import { pipesCopy } from "./copy";
import { defaultPipesSettings, laneStages, pipesModel } from "./model";
import type { PipesConfig } from "./model";

const config: PipesConfig = { scenario: "slowStage", settings: defaultPipesSettings };
const stages = laneStages(config).pipeline;

function frame(step: number, selected = config) {
  let current = pipesModel.initial(selected);
  let previous = current;
  for (let i = 0; i < step; i++) {
    previous = current;
    current = pipesModel.advance(current, selected);
  }
  return { current, previous };
}

function render(step: number, kind: "pipeline" | "monolith", selected = config) {
  const { current, previous } = frame(step, selected);
  return renderToStaticMarkup(<PipesDiagram kind={kind} step={step} lane={current[kind]}
    previous={step ? previous[kind] : null} stages={laneStages(selected).pipeline}
    arrived={current.arrived} text={pipesCopy.en} />);
}

describe("pipes scene", () => {
  it("shows only actual transfers and the waiting backlog at the slow stage", () => {
    const markup = render(6, "pipeline");
    const { current } = frame(6);
    expect(current.pipeline.stages[1].waiting.length).toBeGreaterThanOrEqual(2);
    expect(markup).toContain(`data-depth="${current.pipeline.stages[1].waiting.length}" data-backlog="true"`);
    expect(markup).toContain('data-event="incoming-1"');
    expect(markup).not.toContain('data-event="started-1"');
    expect(markup).toContain('data-rail="link-1"');
  });

  it("shows scaled workers and the model's actual starts", () => {
    const scaled: PipesConfig = { ...config, scenario: "scaleOut" };
    const markup = render(3, "pipeline", scaled);
    const { current } = frame(3, scaled);
    expect(markup).toContain(`data-stage="1" data-working="${current.pipeline.stages[1].working}" data-instances="3"`);
    expect(markup).toContain('data-event="started-1"');
  });

  it("keeps the monolith's single queue and animates internal transitions, not pipeline transfers", () => {
    expect(stages).toHaveLength(3);
    const markup = render(2, "monolith");
    expect(markup).toContain('data-event="internal"');
    expect(markup).not.toContain('data-event="incoming-1"');
    expect(markup).not.toContain('data-rail="stage-1"');
    expect(markup.match(/data-depth=/g)).toHaveLength(1);
    expect(markup).toContain('data-stage="1" data-working="1" data-instances="1"');
  });

  it("renders meaningful idle and completed state without inventing motion", () => {
    const idle = render(0, "pipeline");
    expect(idle).toContain("Arrived 0 / 8");
    expect(idle).not.toContain('data-event=');
    const complete = render(30, "pipeline");
    expect(complete).toContain("Done 8");
    expect(complete).not.toContain('data-event="completed"');
  });

  it("uses localized labels for the filters and pipes", () => {
    const { current } = frame(0);
    const markup = renderToStaticMarkup(<PipesDiagram kind="pipeline" step={0} lane={current.pipeline}
      previous={null} stages={stages} arrived={0} text={pipesCopy.ja} />);
    expect(markup).toContain("パイプ 2");
    expect(markup).toContain("加工");
    expect(markup).toContain("到着 0 / 8");
  });
});
