import { describe, expect, it } from "vitest";
import type { Ingredient, Product } from "@/domain/catalog";
import { localizationFor } from "@/i18n/localization";
import { describeMissingField, newItemField } from "./describe-missing-field";
import { BLANK_PRODUCT, productFields } from "./product-draft";

const salt: Ingredient = {
  id: "salt",
  name: "Salt",
  supplierId: "mill",
  packKind: "sack",
  packGrams: 25_000,
  packPriceCents: 4_000,
};
const beef: Ingredient = { ...salt, id: "beef", name: "Ground beef" };
const pie: Product = {
  id: "pie",
  name: "Meat pie",
  kind: "savory",
  bakedGrams: 80,
  salePriceCents: 450,
  orderStep: 50,
  recipe: {
    yieldUnits: 40,
    waterGrams: 0,
    items: [
      { ingredientId: "beef", grams: 2_400 },
      { ingredientId: "salt", grams: 40 },
    ],
  },
};
const catalog = { products: [{ ...pie, id: "coxinha", name: "Coxinha" }], ingredients: [salt], suppliers: [] };

const missingIn = (product: Product, ingredient = beef) =>
  describeMissingField(localizationFor("en"), product, [ingredient], [], catalog);

describe("describeMissingField", () => {
  it("finds nothing in a complete product, also when it is compared with itself", () => {
    expect(missingIn(pie)).toBeNull();
    expect(
      describeMissingField(localizationFor("en"), pie, [], [], {
        ...catalog,
        products: [pie],
        ingredients: [salt, beef],
      }),
    ).toBeNull();
  });

  it("asks for the name first, then for what the new ingredient needs, then for the rest", () => {
    const unnamed = { ...beef, name: "" };
    expect(missingIn(BLANK_PRODUCT, unnamed)).toEqual({ text: "Give it a name.", field: productFields.name });
    expect(missingIn({ ...pie, name: "COXINHA", salePriceCents: 0 }, unnamed)).toEqual({
      text: "There is already a product with this name.",
      field: productFields.name,
    });
    expect(missingIn({ ...pie, salePriceCents: 0 }, unnamed)).toEqual({
      text: "Give the new ingredient a name.",
      field: newItemField("beef", "name"),
    });
    expect(missingIn({ ...pie, salePriceCents: 0 })).toEqual({
      text: "Say the sale price.",
      field: productFields.salePrice,
    });
  });

  it("names the ingredient without an amount", () => {
    const recipe = { ...pie.recipe, items: [{ ingredientId: "salt", grams: 0 }] };
    expect(missingIn({ ...pie, recipe })).toEqual({
      text: "Say the amount of Salt.",
      field: productFields.amount("salt"),
    });
  });

  it("does not create an ingredient that is already in the list", () => {
    expect(missingIn(pie, { ...beef, name: "salt" })).toMatchObject({
      text: "There is already an ingredient with this name. Choose it from the list.",
    });
  });
});
