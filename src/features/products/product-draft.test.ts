import { describe, expect, it } from "vitest";
import type { Product } from "@/domain/catalog";
import { BLANK_PRODUCT, changesRecipe, entriesOf, productFields, withEntries } from "./product-draft";

const roll: Product = {
  id: "roll",
  name: "French roll",
  kind: "bread",
  bakedGrams: 50,
  salePriceCents: 58,
  orderStep: 20,
  recipe: {
    yieldUnits: 1_400,
    waterGrams: 31_000,
    items: [
      { ingredientId: "flour", grams: 50_000 },
      { ingredientId: "salt", grams: 1_000 },
    ],
  },
};

const nothing = { changes: {}, texts: {} };

describe("withEntries", () => {
  it("changes nothing with no entry, or with the values that are already there", () => {
    expect(withEntries(roll, nothing)).toEqual(roll);
    expect(withEntries(roll, entriesOf(roll))).toEqual(roll);
  });

  it("changes an amount in its place, removes one and adds another at the end", () => {
    const { amount } = productFields;
    const changes = { [amount("yeast")]: 1_500, [amount("salt")]: null, [amount("flour")]: 40_000 };
    expect(withEntries(roll, { ...nothing, changes }).recipe.items).toEqual([
      { ingredientId: "flour", grams: 40_000 },
      { ingredientId: "yeast", grams: 1_500 },
    ]);
  });

  it("builds a new product from what was typed", () => {
    const typed = withEntries(BLANK_PRODUCT, {
      texts: { name: "  Meat pie ", kind: "savory" },
      changes: { "sale-price": 450, "unit-weight": 80, yield: 40, water: 600, "amount/beef": 2_400 },
    });
    expect(typed).toEqual({
      id: "new",
      name: "Meat pie",
      kind: "savory",
      bakedGrams: 80,
      salePriceCents: 450,
      orderStep: 50,
      recipe: { yieldUnits: 40, waterGrams: 600, items: [{ ingredientId: "beef", grams: 2_400 }] },
    });
  });

  it("keeps the step of the orders until the kind changes", () => {
    expect(withEntries(roll, { ...nothing, texts: { kind: "bread" } }).orderStep).toBe(20);
    expect(withEntries(roll, { ...nothing, texts: { kind: "pizza" } }).orderStep).toBe(5);
  });
});

describe("changesRecipe", () => {
  it.each([
    ["the yield", productFields.yieldUnits, true],
    ["the water", productFields.water, true],
    ["an amount", productFields.amount("flour"), true],
    ["the price", productFields.salePrice, false],
    ["the weight of the unit", productFields.bakedGrams, false],
  ])("knows whether %s is part of the recipe", (_, key, expected) => {
    expect(changesRecipe({ [key]: 1 })).toBe(expected);
  });
});
