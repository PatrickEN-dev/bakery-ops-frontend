import { describe, expect, it } from "vitest";
import type { Ingredient, Product } from "./catalog";
import { rawMaterialMargin, recipeCost } from "./costing";

const flour: Ingredient = {
  id: "flour",
  name: "Flour",
  supplierId: "mill",
  packKind: "sack",
  packGrams: 25_000,
  packPriceCents: 8_750,
};

const roll: Product = {
  id: "roll",
  name: "Roll",
  bakedGrams: 50,
  salePriceCents: 58,
  recipe: { yieldUnits: 1_400, waterGrams: 31_000, items: [{ ingredientId: "flour", grams: 50_000 }] },
};

describe("recipeCost", () => {
  it("spreads the batch cost over the yield and ignores water", () => {
    expect(recipeCost(roll, [flour])).toEqual({
      lines: [{ ingredient: flour, grams: 50_000, costCents: 17_500 }],
      batchCostCents: 17_500,
      unitCostCents: 12.5,
    });
  });
});

describe("rawMaterialMargin", () => {
  it.each([
    [50, 12.5, { marginCents: 37.5, marginRate: 0.75 }],
    [10, 12.5, { marginCents: -2.5, marginRate: -0.25 }],
    [0, 12.5, null],
  ])("for a price of %d and a cost of %d is %o", (salePriceCents, unitCostCents, margin) => {
    expect(rawMaterialMargin(salePriceCents, unitCostCents)).toEqual(margin);
  });
});
