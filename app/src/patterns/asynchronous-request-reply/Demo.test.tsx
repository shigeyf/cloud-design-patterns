import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ReplyScene } from "./Demo";
import { replyCopy } from "./copy";
import { defaultReplySettings, replyModel } from "./model";
import type { ReplyConfig, ReplyState } from "./model";

const config: ReplyConfig = { scenario: "success", settings: defaultReplySettings };

function frame(step: number, options = config) {
  let current = replyModel.initial(options);
  let previous: ReplyState | null = null;
  for (let i = 0; i < step; i++) {
    previous = current;
    current = replyModel.advance(current, options);
  }
  return { current, previous };
}

function render(kind: "sync" | "async", step: number, options = config) {
  return renderToStaticMarkup(<ReplyScene kind={kind} {...frame(step, options)} config={options} text={replyCopy.en} />);
}

describe("request-reply scene", () => {
  it("shows a held sync connection without inventing a response while work continues", () => {
    const markup = render("sync", 1);
    expect(markup).toContain('data-connection="held"');
    expect(markup).toContain('data-work="working"');
    expect(markup).toContain('data-packet="request"');
    expect(markup).not.toContain('data-packet="response"');
    expect(render("sync", 2)).not.toContain("data-packet=");
  });

  it("shows a timeout and stops the orphaned response before it reaches the caller", () => {
    expect(render("sync", 5)).toContain('data-connection="closed"');
    const markup = render("sync", 7);
    expect(markup).toContain('data-packet="orphan"');
    expect(markup).toContain("--x3:254px");
    expect(markup).not.toContain('data-packet="response"');
  });

  it("only sends polling traffic at model events and represents failure", () => {
    expect(render("async", 2)).not.toContain("data-packet=");
    const poll = render("async", 3);
    expect(poll).toContain('data-packet="request"');
    expect(poll).toContain('data-packet="response"');
    expect(poll).toContain('class="ar-delayed"');
    expect(poll).toContain('--flow-path:path(&quot;M346 122 L282 122 L218 122 L154 122&quot;)');
    expect(poll).toContain("animation-delay:700ms;animation-duration:650ms");
    const failure = render("async", 7, { ...config, scenario: "failure" });
    expect(failure).toContain('data-work="finished"');
    expect(failure).toContain('class="particle bad"');
  });
});
