import { describe, expect, it } from "vitest";
import { isCoolingClearlyOff, realCoolingMinutes } from "./cooling-time";
import type { Reading } from "./night-floor";
import { momentOfNight, type PastNight } from "./past-night";
import { closedRun, PLANT_WITH_TWO_STOPS, ROLL_AND_CROQUETTE } from "./test-night";
import { floorWith } from "./test-plant";

const BAKED_AT = 1_500;
const EIGHT_NIGHTS = [
  "2026-08-03",
  "2026-08-04",
  "2026-08-05",
  "2026-08-06",
  "2026-08-07",
  "2026-08-08",
  "2026-08-10",
  "2026-08-11",
];

function nightCooling(productionDate: string, ...minutesOfEachRack: (number | null)[]): PastNight {
  const carts = minutesOfEachRack.map((minutes, index) => {
    const baked: Reading = { step: "baked", celsius: 97, at: momentOfNight(productionDate, BAKED_AT) };
    const packed: Reading[] =
      minutes === null ? [] : [{ step: "packed", celsius: 30, at: momentOfNight(productionDate, BAKED_AT + minutes) }];
    return { cartNumber: index + 1, readings: [baked, ...packed] };
  });
  return {
    run: closedRun(productionDate),
    plant: PLANT_WITH_TWO_STOPS,
    specialOrders: [],
    floor: { ...floorWith({}), productionDate, carts },
  };
}

const coolingIn = (...nights: PastNight[]) => [
  ...realCoolingMinutes(nights, { products: ROLL_AND_CROQUETTE, ingredients: [] }),
];

describe("realCoolingMinutes", () => {
  it("is the middle rack, so one forgotten until the morning does not change it", () => {
    expect(coolingIn(nightCooling("2026-08-10", 400, 60), nightCooling("2026-08-11", 70))).toEqual([["roll", 70]]);
  });

  it("is halfway between the two in the middle, in whole minutes", () => {
    expect(coolingIn(nightCooling("2026-08-10", 90, 60), nightCooling("2026-08-11", 81, 70))).toEqual([["roll", 76]]);
  });

  it("says nothing before three racks have both hours", () => {
    expect(coolingIn(nightCooling("2026-08-10", 60, 70), nightCooling("2026-08-11", null))).toEqual([]);
  });

  it("leaves out a rack that was packed before it was baked", () => {
    expect(coolingIn(nightCooling("2026-08-10", 60, 70), nightCooling("2026-08-11", -10))).toEqual([]);
  });

  it("looks only at the last seven nights", () => {
    const racksOf = (withRacks: string) =>
      EIGHT_NIGHTS.map((date) =>
        date === withRacks || date === "2026-08-11" ? nightCooling(date, 60, 60) : nightCooling(date),
      );
    expect(coolingIn(...racksOf("2026-08-04"))).toEqual([["roll", 60]]);
    expect(coolingIn(...racksOf("2026-08-03"))).toEqual([]);
  });
});

describe("isCoolingClearlyOff", () => {
  it("is off from five minutes, to either side", () => {
    expect([55, 56, 64, 65].map((real) => isCoolingClearlyOff(60, real))).toEqual([true, false, false, true]);
  });
});
