import { describe, expect, it } from "vitest";
import { coldRest, isNearlyEmpty, isPackingLate, packingTimes } from "./cart-times";
import type { Cart } from "./oven-program";
import { oneOven, rollBaking } from "./test-plant";

const cart: Cart = {
  number: 1,
  productId: "roll",
  units: 100,
  lines: [],
  routeId: "early",
  isForNextDelivery: false,
  baking: rollBaking,
  oven: 1,
  outOfTheColdAt: 1_400,
  inAt: 1_490,
  outAt: 1_510,
  neededAt: 1_600,
};

describe("the hours of packing", () => {
  it("count from the hour that the rack really left the oven", () => {
    expect(packingTimes({ cart, bakedAt: 1_530 }, oneOven)).toEqual({ coolAt: 1_590, packBy: 1_620 });
    expect(packingTimes({ cart, bakedAt: null }, oneOven)).toBeNull();
  });

  it("are late only after the last minute to pack, and never once the bread is packed", () => {
    const lateAt = (now: number, next: "packed" | null) =>
      isPackingLate({ cart, bakedAt: 1_530, status: { next, heldAt: null, done: [] } }, oneOven, now);
    expect(lateAt(1_620, "packed")).toBe(false);
    expect(lateAt(1_621, "packed")).toBe(true);
    expect(lateAt(1_621, null)).toBe(false);
  });
});

describe("coldRest", () => {
  const judgementOf = (minutes: number, coldRestHours: number) =>
    coldRest({
      cart: { ...cart, baking: { ...rollBaking, coldRestHours } },
      doughAt: 1_400 - minutes,
      leftColdAt: null,
    })?.judgement;

  it("is good from 8 to 16 hours", () => {
    expect([479, 480, 960, 961].map((minutes) => judgementOf(minutes, 12))).toEqual(["short", "good", "good", "long"]);
  });

  it("follows the bread that asks for less than 8 hours, or for more than 16", () => {
    expect([359, 360, 960, 961].map((minutes) => judgementOf(minutes, 6))).toEqual(["short", "good", "good", "long"]);
    expect([479, 480, 1_200, 1_201].map((minutes) => judgementOf(minutes, 20))).toEqual([
      "short",
      "good",
      "good",
      "long",
    ]);
  });

  it("says that there was no rest when the dough came after the hour to leave the cold", () => {
    expect(judgementOf(0, 12)).toBe("none");
    expect(judgementOf(-30, 12)).toBe("none");
  });

  it("ends when the rack left the cold, and before that at the planned hour", () => {
    expect(coldRest({ cart, doughAt: 800, leftColdAt: null })).toEqual({ minutes: 600, judgement: "good" });
    expect(coldRest({ cart, doughAt: 800, leftColdAt: 1_250 })).toEqual({ minutes: 450, judgement: "short" });
  });

  it("says nothing without a dough, nor about a bread that does not rest", () => {
    const toast = { ...cart, baking: { ...rollBaking, restsInTheCold: false } };
    expect(coldRest({ cart, doughAt: null, leftColdAt: 1_400 })).toBeNull();
    expect(coldRest({ cart: toast, doughAt: 800, leftColdAt: null })).toBeNull();
  });
});

describe("isNearlyEmpty", () => {
  it("speaks of a rack with a quarter of its bread or less", () => {
    expect(isNearlyEmpty({ units: 25, baking: rollBaking })).toBe(true);
    expect(isNearlyEmpty({ units: 26, baking: rollBaking })).toBe(false);
  });
});
