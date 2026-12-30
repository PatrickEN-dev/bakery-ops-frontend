import { describe, expect, it } from "vitest";
import { axisLines } from "./axis-lines";

describe("axisLines", () => {
  it("starts at zero, uses round steps and covers the highest value", () => {
    expect(axisLines(625_200)).toEqual([0, 200_000, 400_000, 600_000, 800_000]);
    expect(axisLines(25_446)).toEqual([0, 10_000, 20_000, 30_000]);
    expect(axisLines(100)).toEqual([0, 50, 100]);
  });

  it("never needs more than four steps", () => {
    for (let highest = 1; highest < 100_000_000; highest = Math.ceil(highest * 1.37)) {
      const lines = axisLines(highest);
      expect(lines.length).toBeLessThanOrEqual(5);
      expect(lines.at(-1)).toBeGreaterThanOrEqual(highest);
    }
  });

  it("draws only the base when there is nothing to show", () => {
    expect(axisLines(0)).toEqual([0]);
  });
});
