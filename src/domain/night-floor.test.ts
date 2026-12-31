import { describe, expect, it } from "vitest";
import { badColdRoom, isColdEnough } from "./night-floor";

describe("the cold room", () => {
  it("is right from 3 to 5 °C", () => {
    expect([2, 3, 5, 6].map(isColdEnough)).toEqual([false, true, true, false]);
  });

  it("is judged by its last reading only", () => {
    const warm = { celsius: 8, at: "2026-08-12T20:00:00-03:00" };
    const good = { celsius: 4, at: "2026-08-12T21:00:00-03:00" };
    expect(badColdRoom({ coldRoom: [] })).toBeNull();
    expect(badColdRoom({ coldRoom: [good, warm] })).toBe(warm);
    expect(badColdRoom({ coldRoom: [warm, good] })).toBeNull();
  });
});
