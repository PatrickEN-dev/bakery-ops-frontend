import { describe, expect, it } from "vitest";
import { allergensOf, bestBefore } from "./plant";

describe("bestBefore", () => {
  const plant = { shelfLifeDays: { loaf: 8 } };

  it("counts the days written for the product, or the usual ones of its kind", () => {
    expect(bestBefore(plant, { id: "loaf", kind: "bread" }, "2026-08-12")).toBe("2026-08-20");
    expect(bestBefore(plant, { id: "cake", kind: "sweet" }, "2026-08-12")).toBe("2026-08-17");
  });
});

describe("allergensOf", () => {
  const recipe = (...ids: string[]) => ({
    recipe: { yieldUnits: 1, waterGrams: 0, items: ids.map((ingredientId) => ({ ingredientId, grams: 10 })) },
  });
  const allergens = { flour: ["wheat" as const], tahini: ["sesame" as const], salt: [] };

  it("joins those of the ingredients, always in the same order, and says which nobody marked", () => {
    expect(allergensOf({ allergens }, recipe("tahini", "flour", "salt"))).toEqual({
      contains: ["wheat", "sesame"],
      unknownIngredientIds: [],
    });
    expect(allergensOf({ allergens }, recipe("salt", "cinnamon"))).toEqual({
      contains: [],
      unknownIngredientIds: ["cinnamon"],
    });
  });
});
