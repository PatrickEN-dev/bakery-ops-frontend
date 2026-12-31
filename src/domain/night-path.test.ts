import { describe, expect, it } from "vitest";
import { findById, type Catalog, type Ingredient, type Product } from "./catalog";
import { compareWithRecipes, nightPath, nightYield, type ClosedRun } from "./night-path";
import { pickingList, type IngredientQuantity } from "./production-run";
import { nightOn } from "./test-night";

const ingredient = (id: string, packPriceCents: number): Ingredient => ({
  id,
  name: id,
  supplierId: "mill",
  packKind: "sack",
  packGrams: 1_000,
  packPriceCents,
});

const roll: Product = {
  id: "roll",
  name: "Roll",
  kind: "bread",
  bakedGrams: 50,
  salePriceCents: 58,
  orderStep: 10,
  recipe: {
    yieldUnits: 100,
    waterGrams: 0,
    items: [
      { ingredientId: "flour", grams: 4_000 },
      { ingredientId: "yeast", grams: 200 },
    ],
  },
};

const catalog: Pick<Catalog, "products" | "ingredients"> = {
  ingredients: [ingredient("flour", 400), ingredient("yeast", 2_000)],
  products: [roll],
};

const picking = (flourGrams: number, yeastGrams: number): IngredientQuantity[] => [
  { ingredientId: "flour", grams: flourGrams },
  { ingredientId: "yeast", grams: yeastGrams },
];

function closedNight(picked: IngredientQuantity[], producedUnits: number, shippedUnits = producedUnits): ClosedRun {
  const produced = [{ productId: "roll", units: producedUnits, unitCostCents: 20 }];
  return {
    ...nightOn("2026-08-12"),
    stage: "dispatched",
    orders: [],
    picked: picked.map((item) => {
      const { packGrams, packPriceCents } = findById(catalog.ingredients, item.ingredientId);
      return { ...item, packGrams, packPriceCents };
    }),
    recipes: [],
    produced,
    ...compareWithRecipes(picked, produced, catalog),
    dispatched: [{ customerId: "moon", productId: "roll", units: shippedUnits }],
  };
}

describe("compareWithRecipes", () => {
  it("finds no difference when exactly what the recipes ask for was picked", () => {
    const produced = [{ productId: "roll", units: 1_237 }];
    const picked = pickingList(produced, catalog);
    expect(compareWithRecipes(picked, produced, catalog)).toEqual({ pickedCostCents: 24_752, extraUse: [] });
  });

  it("values what was picked above and below the recipes", () => {
    expect(compareWithRecipes(picking(45_000, 1_500), [{ productId: "roll", units: 1_000 }], catalog)).toEqual({
      pickedCostCents: 21_000,
      extraUse: [
        { ingredientId: "flour", grams: 5_000, costCents: 2_000 },
        { ingredientId: "yeast", grams: -500, costCents: -1_000 },
      ],
    });
  });
});

describe("nightYield", () => {
  it("compares what the recipes ask for with what left the stock", () => {
    expect(nightYield(closedNight(picking(50_000, 2_500), 1_000))).toBe(0.8);
  });

  it("has no value when nothing was picked", () => {
    expect(nightYield(closedNight([], 0))).toBeNull();
  });
});

describe("nightPath", () => {
  it("loses nothing on a right night", () => {
    expect(nightPath(closedNight(picking(40_000, 2_000), 1_000))).toEqual({
      pickedGrams: 42_000,
      pickedCents: 20_000,
      above: null,
      below: null,
      madeCents: 20_000,
      lostUnits: 0,
      lossCents: 0,
      shippedCents: 20_000,
    });
  });

  it("starts what was used above the recipes with the ingredient that costs the most", () => {
    const { above, below, madeCents } = nightPath(closedNight(picking(42_000, 3_000), 1_000));
    expect(above).toEqual({
      costliest: { ingredientId: "yeast", grams: 1_000, costCents: 2_000 },
      others: [{ ingredientId: "flour", grams: 2_000, costCents: 800 }],
      costCents: 2_800,
      isLarge: true,
    });
    expect(below).toBeNull();
    expect(madeCents).toBe(20_000);
  });

  it("counts the ingredients of the units that were not made", () => {
    const { above } = nightPath(closedNight(picking(40_000, 2_000), 900));
    expect(above).toMatchObject({ costliest: { ingredientId: "flour", grams: 4_000 }, costCents: 2_000 });
  });

  it("adds back what was used below the recipes, also when another ingredient was above", () => {
    const { pickedCents, above, below, madeCents } = nightPath(closedNight(picking(45_000, 1_500), 1_000));
    expect(above).toMatchObject({ costliest: { ingredientId: "flour", grams: 5_000 }, costCents: 2_000 });
    expect(below).toMatchObject({ costliest: { ingredientId: "yeast", grams: 500 }, costCents: 1_000 });
    expect([pickedCents, madeCents]).toEqual([21_000, 20_000]);
  });

  it("calls a difference large from 2% of what was made, and always when nothing was made", () => {
    const aboveWith = (flourGrams: number, units: number) =>
      nightPath(closedNight(picking(flourGrams, units * 2), units)).above?.isLarge;
    expect(aboveWith(41_000, 1_000)).toBe(true);
    expect(aboveWith(40_990, 1_000)).toBe(false);
    expect(aboveWith(10, 0)).toBe(true);
  });

  it("takes what stayed in the bakery from what was shipped", () => {
    expect(nightPath(closedNight(picking(40_000, 2_000), 1_000, 992))).toMatchObject({
      madeCents: 20_000,
      lostUnits: 8,
      lossCents: 160,
      shippedCents: 19_800,
    });
  });

  it("adds up in whole reais on every night", () => {
    const wholeReais = (cents: number) => Math.round(cents / 100) * 100;
    for (let night = 0; night < 200; night += 1) {
      const units = 500 + ((night * 7_919) % 1_000);
      const picked = picking(20_000 + ((night * 104_729) % 40_000), 1_000 + ((night * 1_299_709) % 3_000));
      const path = nightPath(closedNight(picked, units, units - (night % 40)));
      const aboveCents = wholeReais(path.above?.costCents ?? 0);
      const belowCents = wholeReais(path.below?.costCents ?? 0);
      expect(path.pickedCents - aboveCents + belowCents, `night ${night}`).toBe(path.madeCents);
      expect(path.madeCents - wholeReais(path.lossCents), `night ${night}`).toBe(path.shippedCents);
      expect(path.shippedCents % 100, `night ${night}`).toBe(0);
    }
  });
});
