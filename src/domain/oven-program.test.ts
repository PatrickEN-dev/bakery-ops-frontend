import { describe, expect, it } from "vitest";
import { missingCarts } from "./oven-program";
import { oneOven, programOf, rollBaking } from "./test-plant";

describe("ovenProgram", () => {
  it("counts back the cooling time of each bread, so a loaf goes before a roll of the same route", () => {
    const plant = { ...oneOven, baking: { roll: rollBaking, loaf: { ...rollBaking, coolingMinutes: 120 } } };
    const { carts } = programOf({ roll: 100, loaf: 100 }, plant);
    expect(carts.map(({ productId, neededAt }) => [productId, neededAt])).toEqual([
      ["loaf", 1_540],
      ["roll", 1_600],
    ]);
  });

  it("tells the oven of each rack", () => {
    const { carts } = programOf({ roll: 400 }, { ...oneOven, ovens: 2 });
    expect(carts.map(({ oven }) => oven)).toEqual([1, 2, 1, 2]);
  });
});

describe("missingCarts", () => {
  it("counts the racks that the bakery does not have", () => {
    const program = programOf({ roll: 500 }, oneOven);
    expect(missingCarts(program, { carts: 5 })).toBe(0);
    expect(missingCarts(program, { carts: 3 })).toBe(2);
  });
});
