import { describe, expect, it } from "vitest";
import type { Catalog } from "./catalog";
import {
  catalogOfNight,
  gramsOf,
  pickingList,
  quantitiesBeyond,
  recipeConsumption,
  roundUpToScale,
  runLosses,
  summarizeRunLosses,
  type ProductionRun,
} from "./production-run";
import { nightOn } from "./test-night";

const catalog: Pick<Catalog, "products" | "ingredients"> = {
  ingredients: ["flour", "yeast", "cheese"].map((id) => ({
    id,
    name: id,
    supplierId: "mill",
    packKind: "sack",
    packGrams: 25_000,
    packPriceCents: 10_000,
  })),
  products: [
    {
      id: "roll",
      name: "Roll",
      kind: "bread",
      bakedGrams: 50,
      salePriceCents: 58,
      orderStep: 10,
      recipe: {
        yieldUnits: 1_000,
        waterGrams: 0,
        items: [
          { ingredientId: "flour", grams: 35_000 },
          { ingredientId: "yeast", grams: 1_000 },
        ],
      },
    },
    {
      id: "loaf",
      name: "Loaf",
      kind: "bread",
      bakedGrams: 500,
      salePriceCents: 590,
      orderStep: 10,
      recipe: { yieldUnits: 10, waterGrams: 0, items: [{ ingredientId: "flour", grams: 3_000 }] },
    },
  ],
};

describe("catalogOfNight", () => {
  const open: ProductionRun = { ...nightOn("2027-03-10"), stage: "open", orders: [] };

  it("follows the recipes of the catalog until the ingredients are picked", () => {
    expect(catalogOfNight(open, catalog)).toBe(catalog);
  });

  it("keeps the recipes, the packs and the prices that were picked, without what was created later, with the current names", () => {
    const recipe = { yieldUnits: 900, waterGrams: 0, items: [{ ingredientId: "flour", grams: 40_000 }] };
    const flour = { ingredientId: "flour", grams: 40_000, packGrams: 20_000, packPriceCents: 7_000 };
    const night = catalogOfNight(
      { ...open, stage: "picked", picked: [flour], recipes: [{ productId: "roll", recipe }] },
      catalog,
    );
    expect(night.ingredients).toEqual(
      catalog.ingredients.map((ingredient) =>
        ingredient.id === "flour" ? { ...ingredient, packGrams: 20_000, packPriceCents: 7_000 } : ingredient,
      ),
    );
    expect(night.products).toEqual([expect.objectContaining({ id: "roll", name: "Roll", recipe })]);
  });
});

describe("recipeConsumption", () => {
  it("needs 70 kg of flour for 2,000 units at 35 g each", () => {
    const consumption = recipeConsumption([{ productId: "roll", units: 2_000 }], catalog);
    expect(gramsOf(consumption, "flour")).toBe(70_000);
  });

  it("adds the same ingredient across products and never rounds batches up", () => {
    const consumption = recipeConsumption(
      [
        { productId: "roll", units: 1_500 },
        { productId: "loaf", units: 5 },
      ],
      catalog,
    );
    expect(consumption).toEqual([
      { ingredientId: "flour", grams: 54_000 },
      { ingredientId: "yeast", grams: 1_500 },
      { ingredientId: "cheese", grams: 0 },
    ]);
  });
});

describe("pickingList", () => {
  it("rounds up to what the scale can weigh", () => {
    const list = pickingList([{ productId: "roll", units: 1_501 }], catalog);
    expect(gramsOf(list, "flour")).toBe(52_540);
    expect(gramsOf(list, "yeast")).toBe(1_510);
  });

  it("keeps an exact amount in spite of floating-point noise", () => {
    expect(roundUpToScale(7_400.000000000001)).toBe(7_400);
    expect(roundUpToScale(7_400.01)).toBe(7_410);
  });
});

describe("quantitiesBeyond", () => {
  it("finds what goes beyond the other side, product by product", () => {
    const orders = [
      { productId: "roll", units: 60 },
      { productId: "roll", units: 40 },
      { productId: "loaf", units: 20 },
    ];
    const produced = [
      { productId: "roll", units: 97 },
      { productId: "loaf", units: 25 },
    ];
    expect(quantitiesBeyond(orders, produced)).toEqual([{ productId: "roll", units: 3 }]);
    expect(quantitiesBeyond(produced, orders)).toEqual([{ productId: "loaf", units: 5 }]);
    expect(quantitiesBeyond(orders, orders)).toEqual([]);
  });
});

describe("runLosses", () => {
  it("counts what was produced and not dispatched, at the cost of that day", () => {
    const produced = [{ productId: "roll", units: 1_000, unitCostCents: 15 }];
    const dispatched = [
      { customerId: "a", productId: "roll", units: 600 },
      { customerId: "b", productId: "roll", units: 380 },
    ];
    expect(runLosses(produced, dispatched)).toEqual([{ productId: "roll", units: 20, lossCents: 300 }]);
    expect(summarizeRunLosses(produced, dispatched)).toEqual({ lostUnits: 20, lossCents: 300 });
  });
});
