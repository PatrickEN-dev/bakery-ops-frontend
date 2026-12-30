import { describe, expect, it } from "vitest";
import type { Ingredient, Product } from "./catalog";
import { problemOfIngredient, problemOfProduct, type IngredientProblem, type ProductProblem } from "./catalog-problems";

const pie: Product = {
  id: "pie",
  name: "Meat pie",
  kind: "savory",
  bakedGrams: 80,
  salePriceCents: 450,
  orderStep: 50,
  recipe: { yieldUnits: 40, waterGrams: 0, items: [{ ingredientId: "beef", grams: 2_000 }] },
};

const beef: Ingredient = {
  id: "beef",
  name: "Ground beef",
  supplierId: "butcher",
  packKind: "box",
  packGrams: 5_000,
  packPriceCents: 16_000,
};

describe("problemOfProduct", () => {
  const withRecipe = (part: Partial<Product["recipe"]>): Product => ({ ...pie, recipe: { ...pie.recipe, ...part } });

  it.each<[string, Product, ProductProblem | null]>([
    ["nothing when all is filled in", pie, null],
    ["a name of only dots", { ...pie, name: " ... " }, { kind: "no-name" }],
    ["the name of another product", { ...pie, name: "Cheese pie" }, { kind: "name-taken" }],
    ["the same name with other accents and capitals", { ...pie, name: "PÃO-DOCE" }, { kind: "name-taken" }],
    ["an empty recipe", withRecipe({ items: [] }), { kind: "no-ingredient" }],
    [
      "an ingredient without an amount",
      withRecipe({ items: [...pie.recipe.items, { ingredientId: "salt", grams: 0 }] }),
      { kind: "no-amount", ingredientId: "salt" },
    ],
    ["a recipe that makes nothing", withRecipe({ yieldUnits: 0 }), { kind: "no-yield" }],
    ["a unit without weight", { ...pie, bakedGrams: 0 }, { kind: "no-weight" }],
    ["a unit without price", { ...pie, salePriceCents: 0 }, { kind: "no-price" }],
  ])("finds %s", (_, product, problem) => {
    expect(problemOfProduct(product, ["Cheese pie", "pão doce"])).toEqual(problem);
  });
});

describe("problemOfIngredient", () => {
  it.each<[string, Partial<Ingredient>, IngredientProblem | null]>([
    ["nothing when all is filled in", {}, null],
    ["a missing name", { name: "" }, "no-name"],
    ["the name of another ingredient", { name: "SALT" }, "name-taken"],
    ["a pack without weight", { packGrams: 0 }, "no-weight"],
    ["a pack without price", { packPriceCents: 0 }, "no-price"],
  ])("finds %s", (_, part, problem) => {
    expect(problemOfIngredient({ ...beef, ...part }, ["Salt"])).toBe(problem);
  });
});
