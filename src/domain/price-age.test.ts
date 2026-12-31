import { describe, expect, it } from "vitest";
import { hasOldPrice } from "./price-age";

describe("hasOldPrice", () => {
  it.each([
    ["2026-08-12", false],
    ["2026-07-13", false],
    ["2026-07-12", true],
    [undefined, false],
  ])("on August 12, a price from %s is old: %s", (pricedOn, isOld) => {
    expect(hasOldPrice({ pricedOn }, "2026-08-12")).toBe(isOld);
  });
});
