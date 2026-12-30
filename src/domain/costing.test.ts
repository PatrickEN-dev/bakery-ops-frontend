import { describe, expect, it } from "vitest";
import type { Ingredient, Product } from "./catalog";
import { leastProfitableFirst, rawMaterialMargin, recipeCost } from "./costing";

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
  orderStep: 10,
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

describe("leastProfitableFirst", () => {
  it("orders by what is left of each sale and puts a product without a price last", () => {
    const withPrice = (id: string, salePriceCents: number): Product => ({ ...roll, id, salePriceCents });
    const products = [withPrice("free", 0), withPrice("good", 50), withPrice("loss", 10), withPrice("fair", 25)];
    expect(leastProfitableFirst({ products, ingredients: [flour] }).map(({ id }) => id)).toEqual([
      "loss",
      "fair",
      "good",
      "free",
    ]);
  });
});
