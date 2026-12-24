import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { OffloadScene } from "./OffloadScene";
import { offloadCopy } from "./copy";
import { defaultOffloadConfig, offloadModel } from "./model";
import type { OffloadConfig } from "./model";

function frame(config: OffloadConfig, step: number, offloaded: boolean) {
  let state = offloadModel.initial(config);
  for (let i = 0; i < step; i++) state = offloadModel.advance(state, config);
  return renderToStaticMarkup(<OffloadScene offloaded={offloaded} state={state} config={config} text={offloadCopy.en} />);
}

function route(markup: string, name: string) {
  const start = markup.indexOf(`data-route="${name}"`);
  const end = markup.indexOf('data-route="', start + 1);
  return markup.slice(start, end < 0 ? markup.indexOf('class="iso-node"', start) : end);
}

describe("gateway offloading scene", () => {
  it("stops unauthenticated requests at the gateway but shows the unguarded payment acceptance", () => {
    const guarded = frame(defaultOffloadConfig, 3, true);
    expect(route(guarded, "client-gateway")).toContain('data-rejected="true"');
    expect(route(guarded, "service-2")).not.toContain('class="offload-packet"');
    const direct = route(frame(defaultOffloadConfig, 3, false), "service-2");
    expect(direct).toContain('data-kind="unauthenticated"');
    expect(direct).toContain('data-response="true"');
    expect(direct).not.toContain('data-rejected="true"');
  });

  it("forwards only valid flood requests and returns both kinds of rejection", () => {
    const config = { ...defaultOffloadConfig, scenario: "flood" } as const;
    const markup = frame(config, 1, true);
    const entry = route(markup, "client-gateway");
    expect(entry).toContain('data-kind="unauthenticated" data-response="true" data-rejected="true"');
    expect(entry).toContain('data-kind="overLimit" data-response="true" data-rejected="true"');
    for (let i = 0; i < config.services; i++) {
      const branch = route(markup, `service-${i}`);
      expect(branch).not.toContain('data-kind="unauthenticated"');
      expect(branch).not.toContain('data-kind="overLimit"');
    }
  });

  it("does not invent traffic during certificate renewal", () => {
    const config = { ...defaultOffloadConfig, scenario: "certificate" } as const;
    for (const offloaded of [false, true]) {
      expect(frame(config, 1, offloaded)).not.toContain('class="offload-packet"');
      expect(frame(config, 2, offloaded)).not.toContain('class="offload-packet"');
    }
  });
});
