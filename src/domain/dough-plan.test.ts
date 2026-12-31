import { describe, expect, it } from "vitest";
import { doughOfCart, doughPlan } from "./dough-plan";
import type { Plant } from "./plant";
import { breadOf, oneOven, programOf, rollBaking } from "./test-plant";

function doughsOf(units: Record<string, number>, plant: Plant = oneOven, mixingMinutes?: number) {
  const products = Object.keys(units).map((id) => {
    const bread = breadOf(id);
    return mixingMinutes === undefined ? bread : { ...bread, recipe: { ...bread.recipe, mixingMinutes } };
  });
  return doughPlan(programOf(units, plant).carts, products, plant);
}

const hoursOf = (doughs: ReturnType<typeof doughPlan>) => doughs.map(({ startsAt, readyBy }) => [startsAt, readyBy]);

describe("doughPlan", () => {
  it("counts each dough back from its rack: the oven, the warm up, the hours in the cold and the mixer", () => {
    expect(programOf({ roll: 300 }, oneOven).carts.map(({ inAt }) => inAt)).toEqual([1_490, 1_520, 1_550]);
    expect(hoursOf(doughsOf({ roll: 300 }))).toEqual([
      [665, 680],
      [695, 710],
      [725, 740],
    ]);
  });

  it("makes one dough after the other, so a slow mixer starts the first ones earlier", () => {
    expect(hoursOf(doughsOf({ roll: 300 }, { ...oneOven, mixingMinutes: 40 }))).toEqual([
      [620, 680],
      [660, 710],
      [700, 740],
    ]);
  });

  it("mixes for the minutes of the settings or of the recipe, whichever is longer", () => {
    expect(doughsOf({ roll: 100 }, oneOven, 25)).toMatchObject([{ minutes: 25 }]);
    expect(doughsOf({ roll: 100 }, oneOven, 5)).toMatchObject([{ minutes: 15 }]);
  });

  it("has a dough that fills two racks ready for the first of them", () => {
    const doughs = doughsOf({ roll: 300 }, { ...oneOven, mixerGrams: 10_000 });
    expect(doughs).toMatchObject([
      { number: 1, count: 2, units: 150, readyBy: 680, cartNumbers: [1, 2] },
      { number: 2, count: 2, units: 150, readyBy: 710, cartNumbers: [2, 3] },
    ]);
    expect(doughOfCart(doughs, 2)?.number).toBe(1);
    expect(doughOfCart(doughs, 3)?.number).toBe(2);
    expect(doughOfCart(doughs, 4)).toBeUndefined();
  });

  it("starts with the bread that rests longer, also when it bakes later", () => {
    const plant = { ...oneOven, baking: { roll: rollBaking, loaf: { ...rollBaking, coldRestHours: 8 } } };
    expect(programOf({ loaf: 100, roll: 100 }, plant).carts.map(({ productId }) => productId)).toEqual([
      "loaf",
      "roll",
    ]);
    expect(doughsOf({ loaf: 100, roll: 100 }, plant)).toMatchObject([
      { productId: "roll", readyBy: 740 },
      { productId: "loaf", readyBy: 950 },
    ]);
  });

  it("only has to be ready for the oven when the bread does not rest in the cold", () => {
    const plant = { ...oneOven, baking: { toast: { ...rollBaking, restsInTheCold: false } } };
    expect(hoursOf(doughsOf({ toast: 100 }, plant))).toEqual([[1_535, 1_550]]);
  });

  it("asks for no dough when nothing goes to the oven", () => {
    expect(doughsOf({ roll: 0 })).toEqual([]);
  });
});
