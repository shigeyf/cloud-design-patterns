import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EventScene } from "./EventScene";
import { defaultEventSourcingConfig, eventSourcingModel, type EventSourcingConfig } from "./model";

function frame(steps: number, config: EventSourcingConfig = defaultEventSourcingConfig) {
  let state = eventSourcingModel.initial(config);
  for (let i = 0; i < steps; i++) state = eventSourcingModel.advance(state, config);
  return state;
}

function scene(steps: number, sourced: boolean, config?: EventSourcingConfig) {
  return renderToStaticMarkup(<EventScene state={frame(steps, config)} sourced={sourced} />);
}

describe("event sourcing traffic", () => {
  it("is idle until an operation is issued and shows an append without inventing a replay", () => {
    expect(scene(0, true)).not.toContain("data-traffic=");
    const markup = scene(1, true);
    expect(markup.match(/data-traffic="event"/g)).toHaveLength(1);
    expect(markup).toContain('data-traffic="request"');
    expect(markup).toContain('data-traffic="success"');
    expect(markup).not.toContain('data-traffic="snapshot"');
  });

  it("returns an unavailable answer from the row, not from nonexistent history", () => {
    const markup = scene(5, false);
    expect(markup).toContain('data-traffic="failure"');
    expect(markup).not.toContain('data-traffic="event"');
    expect(markup).not.toContain('data-traffic="success"');
    expect(markup).toContain("M160 99 H110");
  });

  it("shows a snapshot and only the events replayed after it on a historical question", () => {
    const config: EventSourcingConfig = { scenario: "snapshot", snapshotEvery: 4 };
    const markup = scene(9, true, config);
    expect(markup.match(/data-traffic="snapshot"/g)).toHaveLength(1);
    expect(markup.match(/data-traffic="event"/g)).toHaveLength(3);
    expect(markup).toContain('data-traffic="success"');
  });

  it("rebuilds a new aggregate from all events, not from balance snapshots", () => {
    const config: EventSourcingConfig = { scenario: "newView", snapshotEvery: 2 };
    const markup = scene(6, true, config);
    expect(markup.match(/data-traffic="event"/g)).toHaveLength(5);
    expect(markup).not.toContain('data-traffic="snapshot"');
  });
});
