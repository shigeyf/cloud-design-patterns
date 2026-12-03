import { describe, expect, it } from "vitest";
import { defaultThrottlingConfig, simulateThrottling } from "./model";

describe("throttling", () => {
  it("rejects excess at the server without forwarding it to the same backend", () => {
    expect(simulateThrottling(defaultThrottlingConfig)).toEqual({
      capacity: 4,
      unprotected: { forwarded: 10, aboveCapacity: 6 },
      protected: {
        forwarded: 4,
        unusedCapacity: 0,
        rejection: { count: 6, status: 429, retryAfter: 1 },
      },
    });
  });

  it.each([0, 3, 4])("does not issue 429 or Retry-After within capacity (%d offered)", offered => {
    const result = simulateThrottling({ ...defaultThrottlingConfig, offered });
    expect(result.protected).toEqual({ forwarded: offered, unusedCapacity: 4 - offered, rejection: null });
    expect(result.unprotected).toEqual({ forwarded: offered, aboveCapacity: 0 });
  });

  it("reflects a changed capacity and shares the selected window boundary with rejected callers", () => {
    const result = simulateThrottling({ offered: 10, capacity: 8, windowSeconds: 5 });
    expect(result.protected.forwarded).toBe(8);
    expect(result.protected.rejection).toEqual({ count: 2, status: 429, retryAfter: 5 });
  });
});
