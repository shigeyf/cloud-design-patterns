import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { replay } from "./model";
import { ValetScene } from "./ValetScene";

function scene(scenario: "normal" | "expired" | "overreach", step: number, name: "with" | "without") {
  const state = replay({ scenario, size: 10 }, step)[step];
  const markup = renderToStaticMarkup(<ValetScene name={name} event={state.last} lane={state[name]} step={step} />);
  const traffic = [...markup.matchAll(/data-route="([^"]+)" data-kind="([^"]+)"/g)].map(([, route, kind]) => `${route}:${kind}`);
  return { markup, traffic };
}

describe("valet key scene", () => {
  it("shows authorization and key issuance in opposite directions", () => {
    expect(scene("normal", 1, "with").traffic).toEqual(["client-app:request"]);
    expect(scene("normal", 2, "with").traffic).toEqual(["app-client:key"]);
    expect(scene("normal", 2, "without").traffic).toEqual(["app-client:ok"]);
  });

  it("routes uploads through the app only in the relay lane", () => {
    expect(scene("normal", 3, "without").traffic).toEqual([
      "client-app:request", "app-storage:request", "storage-app:ok", "app-client:ok",
    ]);
    expect(scene("normal", 3, "with").traffic).toEqual(["direct:request", "direct-return:ok"]);
    expect(scene("normal", 3, "without").markup.includes("vk-direct-rail")).toBe(false);
  });

  it("shows expiry and scope denials at the right boundary, then renews before retry", () => {
    expect(scene("expired", 3, "with").traffic).toEqual([]);
    expect(scene("expired", 4, "with").traffic).toEqual(["direct:request", "direct-return:denied"]);
    expect(scene("expired", 5, "with").traffic).toEqual([
      "client-app:request", "app-client:key", "direct:request", "direct-return:ok",
    ]);
    expect(scene("expired", 5, "without").traffic).toEqual([]);
    expect(scene("overreach", 4, "without").traffic).toEqual(["client-app:request", "app-client:denied"]);
    expect(scene("overreach", 5, "with").traffic).toEqual(["direct:request", "direct-return:denied"]);
  });
});
