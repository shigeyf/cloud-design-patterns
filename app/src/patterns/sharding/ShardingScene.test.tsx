import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { shardingCopy } from "./copy";
import { defaultShardingConfig, shardingModel } from "./model";
import { ShardingScene } from "./ShardingScene";

function scene(loads: readonly number[], capacity = 6, sharded = true) {
  return renderToStaticMarkup(<ShardingScene loads={loads} capacity={capacity} step={1}
    sharded={sharded} text={shardingCopy.en} />);
}

describe("sharding scene", () => {
  it("only sends traffic to routes with requests and distinguishes overloaded responses", () => {
    const config = { ...defaultShardingConfig, scenario: "sequential" as const, strategy: "range" as const };
    const state = shardingModel.advance(shardingModel.initial(config), config);
    const markup = scene(state.loads);
    expect(markup.match(/data-traffic="request"/g)).toHaveLength(1);
    expect(markup.match(/data-traffic="served"/g)).toHaveLength(1);
    expect(markup.match(/data-traffic="rejected"/g)).toHaveLength(1);
    expect(markup).toContain('data-route="3"');
    expect(markup).toContain("Shard 4");
    expect(markup).toContain("Load 12 / 6");
  });

  it("does not invent rejected or idle-shard traffic", () => {
    const markup = scene([2, 0, 3]);
    expect(markup.match(/data-traffic="request"/g)).toHaveLength(2);
    expect(markup.match(/data-traffic="served"/g)).toHaveLength(2);
    expect(markup).not.toContain('data-traffic="rejected"');
    expect(scene([0], 6, false)).not.toContain("data-traffic=");
  });
});
