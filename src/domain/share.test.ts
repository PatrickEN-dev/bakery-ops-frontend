import { describe, expect, it } from "vitest";
import { wholePercentages } from "./share";

describe("wholePercentages", () => {
  it.each([
    [
      [1, 1, 1],
      [34, 33, 33],
    ],
    [
      [587, 211, 124, 78],
      [59, 21, 12, 8],
    ],
    [
      [50, 50],
      [50, 50],
    ],
    [
      [0, 7],
      [0, 100],
    ],
    [
      [0, 0],
      [0, 0],
    ],
    [[], []],
  ])("splits %j into %j", (parts, percentages) => {
    expect(wholePercentages(parts)).toEqual(percentages);
  });

  it("always adds up to 100", () => {
    for (let size = 1; size <= 12; size += 1) {
      const parts = Array.from({ length: size }, (_, index) => (index * 37 + 11) % 101);
      expect(wholePercentages(parts).reduce((sum, value) => sum + value, 0)).toBe(100);
    }
  });
});
