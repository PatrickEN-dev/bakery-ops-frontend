import { describe, expect, it } from "vitest";
import { badColdRoom, isAbovePossible, isColdEnough, stoppedMinutesAfter } from "./night-floor";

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

describe("a stop of the oven", () => {
  const TEN_AT_NIGHT = 22 * 60;
  const minutesOf = (clock: string, minutes: number | null) =>
    stoppedMinutesAfter(TEN_AT_NIGHT, {
      productionDate: "2026-08-12",
      stops: [{ id: "stop", cause: "power", startedAt: `2026-08-${clock}:00-03:00`, minutes }],
    });

  it("only delays the night by the minutes after the oven starts", () => {
    expect(minutesOf("12T12:00", 60)).toBe(0);
    expect(minutesOf("12T21:30", 45)).toBe(15);
    expect(minutesOf("13T00:30", 45)).toBe(45);
    expect(minutesOf("13T00:30", null)).toBe(0);
  });
});

describe("a temperature that a bread cannot have", () => {
  it("is above 100 °C in the middle of the bread, and only there", () => {
    expect(isAbovePossible({ step: "baked", celsius: 101 })).toBe(true);
    expect(isAbovePossible({ step: "baked", celsius: 100 })).toBe(false);
    expect(isAbovePossible({ step: "dough", celsius: 101 })).toBe(false);
  });
});
