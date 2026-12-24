import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CacheScene } from "./CacheScene";
import { cacheAsideModel, defaultCacheAsideConfig, type CacheAsideConfig } from "./model";

const labels = { app: "App", cache: "Cache", database: "Database" };

function frame(steps: number, config: CacheAsideConfig = defaultCacheAsideConfig) {
  let state = cacheAsideModel.initial(config);
  for (let i = 0; i < steps; i++) state = cacheAsideModel.advance(state, config);
  return state;
}

function packets(steps: number, lane: "direct" | "guarded", config?: CacheAsideConfig) {
  const html = renderToStaticMarkup(<CacheScene state={frame(steps, config)} lane={lane} labels={labels} />);
  return [...html.matchAll(/data-route="([^"]+)" data-direction="([^"]+)" data-action="([^"]+)"(?: data-stale="([^"]+)")?/g)]
    .map(([, route, direction, action, stale]) => `${route}:${action}:${direction}${stale ? ":stale" : ""}`);
}

describe("cache-aside scene traffic", () => {
  it("shows a miss followed by a database read and cache fill, while the baseline only reads the database", () => {
    expect(packets(1, "guarded")).toEqual([
      "cache:GET:request", "cache:GET:response", "database:SELECT:request",
      "database:SELECT:response", "cache:SET:request", "cache:SET:response",
    ]);
    expect(packets(1, "direct")).toEqual(["database:SELECT:request", "database:SELECT:response"]);
    expect(packets(2, "guarded")).toEqual(["cache:GET:request", "cache:GET:response"]);
  });

  it("only deletes after an invalidating update and marks stale cache responses", () => {
    const invalidating = { ...defaultCacheAsideConfig, scenario: "invalidate" as const };
    const stale = { ...defaultCacheAsideConfig, scenario: "stale" as const };
    expect(packets(3, "guarded", invalidating)).toEqual([
      "database:UPDATE:request", "database:UPDATE:response", "cache:DEL:request", "cache:DEL:response",
    ]);
    expect(packets(3, "guarded", stale)).toEqual(["database:UPDATE:request", "database:UPDATE:response"]);
    expect(packets(4, "guarded", stale)).toEqual(["cache:GET:request", "cache:GET:response:stale"]);
  });

  it("does not invent traffic on cache loss or before the first operation", () => {
    expect(packets(0, "guarded")).toEqual([]);
    expect(packets(4, "guarded", { ...defaultCacheAsideConfig, scenario: "restart" })).toEqual([]);
  });
});
