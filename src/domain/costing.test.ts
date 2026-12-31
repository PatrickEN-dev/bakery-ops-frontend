import { describe, expect, it } from "vitest";
import type { Ingredient, Product } from "./catalog";
import {
  doughGramsPerUnit,
  leastProfitableFirst,
  rawMaterialMargin,
  recipeCost,
  stockValueCents,
  unitCostChanges,
} from "./costing";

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
  kind: "bread",
  bakedGrams: 50,
  salePriceCents: 58,
  orderStep: 10,
  recipe: { yieldUnits: 1_400, waterGrams: 31_000, items: [{ ingredientId: "flour", grams: 50_000 }] },
};

describe("recipeCost", () => {
  it("spreads the batch cost over the yield and ignores water", () => {
    expect(recipeCost(roll, [flour])).toEqual({ batchCostCents: 17_500, unitCostCents: 12.5 });
  });

  it.each<[string, Partial<Product["recipe"]>, number]>([
    ["half of the ingredient", { items: [{ ingredientId: "flour", grams: 25_000 }] }, 6.25],
    ["half of the yield", { yieldUnits: 700 }, 25],
    [
      "one more ingredient",
      {
        items: [
          { ingredientId: "flour", grams: 50_000 },
          { ingredientId: "salt", grams: 1_000 },
        ],
      },
      12.7,
    ],
  ])("follows %s", (_, part, unitCostCents) => {
    const salt = { ...flour, id: "salt", packGrams: 1_000, packPriceCents: 280 };
    expect(recipeCost({ ...roll, recipe: { ...roll.recipe, ...part } }, [flour, salt]).unitCostCents).toBeCloseTo(
      unitCostCents,
    );
  });
});

describe("stockValueCents", () => {
  it("is what the ingredients in stock cost at the price of today", () => {
    const salt = { ...flour, id: "salt", packGrams: 1_000, packPriceCents: 280 };
    const balances = [
      { ingredientId: "flour", grams: 50_000 },
      { ingredientId: "salt", grams: 500 },
    ];
    expect(stockValueCents(balances, [flour, salt])).toBe(17_640);
  });
});

describe("doughGramsPerUnit", () => {
  it("shares the ingredients and the water among the units", () => {
    expect(doughGramsPerUnit({ ...roll.recipe, yieldUnits: 1_000 })).toBe(81);
  });
});

describe("unitCostChanges", () => {
  it("has the cost before and after of the products that use what got dearer", () => {
    const water: Product = { ...roll, id: "water", recipe: { ...roll.recipe, items: [] } };
    expect(unitCostChanges([roll, water], [flour], [{ ...flour, packPriceCents: 9_450 }])).toEqual([
      { product: roll, costBeforeCents: 12.5, costAfterCents: 13.5 },
    ]);
    expect(unitCostChanges([roll, water], [flour], [flour])).toEqual([]);
  });
});

describe("rawMaterialMargin", () => {
  it.each([
    [50, 12.5, { marginCents: 37.5, marginRate: 0.75 }],
    [10, 12.5, { marginCents: -2.5, marginRate: -0.25 }],
  ])("for a price of %d and a cost of %d is %o", (salePriceCents, unitCostCents, margin) => {
    expect(rawMaterialMargin(salePriceCents, unitCostCents)).toEqual(margin);
  });
});

describe("leastProfitableFirst", () => {
  it("orders by what is left of each sale, the smallest part first", () => {
    const withPrice = (id: string, salePriceCents: number): Product => ({ ...roll, id, salePriceCents });
    const products = [withPrice("good", 50), withPrice("loss", 10), withPrice("fair", 25)];
    expect(leastProfitableFirst({ products, ingredients: [flour] }).map(({ id }) => id)).toEqual([
      "loss",
      "fair",
      "good",
    ]);
  });
});
