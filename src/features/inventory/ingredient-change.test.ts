import { describe, expect, it } from "vitest";
import type { Ingredient } from "@/domain/catalog";
import { ingredientChangeOf } from "./ingredient-change";
import { allergensIn, ingredientFields, textOfAllergens } from "./ingredient-draft";
import { supplierFields } from "./supplier-draft";

const mill = { id: "mill", name: "Mill", leadDays: 2 };
const flour: Ingredient = {
  id: "flour",
  name: "Flour",
  supplierId: "mill",
  packKind: "sack",
  packGrams: 25_000,
  packPriceCents: 8_750,
  pricedOn: "2026-08-03",
};
const nothing = { changes: {}, texts: {} };
const panel = {
  now: nothing,
  seen: nothing,
  ingredient: flour,
  supplier: { supplier: mill, saved: mill },
  savedAllergens: ["wheat" as const],
  answeredPriceCents: null,
};

describe("ingredientChangeOf", () => {
  it("has nothing to save when nothing was typed", () => {
    expect(ingredientChangeOf(panel)).toEqual({ ingredients: [], suppliers: [], allergens: [] });
  });

  it("keeps the date of the price when only the name is corrected", () => {
    const now = { ...nothing, texts: { [ingredientFields.name]: " Strong flour " } };
    expect(ingredientChangeOf({ ...panel, now }).ingredients).toEqual([
      { before: flour, after: { ...flour, name: "Strong flour" } },
    ]);
  });

  it("dates the price again when the pack has another weight, with the price that was answered", () => {
    const now = { ...nothing, changes: { [ingredientFields.packWeight]: 20_000 } };
    const [change] = ingredientChangeOf({ ...panel, now, answeredPriceCents: 7_000 }).ingredients;
    expect(change?.after).toEqual({ ...flour, packGrams: 20_000, packPriceCents: 7_000, pricedOn: undefined });
  });

  it("corrects the name of the supplier from the one that was on the screen", () => {
    const now = { ...nothing, texts: { [supplierFields.name("mill")]: "Old Mill" } };
    const supplier = { supplier: { ...mill, name: "Old Mill" }, saved: mill };
    expect(ingredientChangeOf({ ...panel, now, supplier })).toEqual({
      ingredients: [],
      suppliers: [{ before: mill, after: { ...mill, name: "Old Mill" } }],
      allergens: [],
    });
  });

  it("marks the allergens", () => {
    const now = { ...nothing, texts: { [ingredientFields.allergens]: "none" } };
    expect(ingredientChangeOf({ ...panel, now }).allergens).toEqual([
      { ingredientId: "flour", before: ["wheat"], after: [] },
    ]);
  });
});

describe("the allergens in the draft of a panel", () => {
  it.each([[null], [[]], [["wheat" as const, "fish" as const]]])("keeps %j", (marked) => {
    expect(allergensIn(textOfAllergens(marked))).toEqual(marked);
  });
});
