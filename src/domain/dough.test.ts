import { describe, expect, it } from "vitest";
import { doughSheet } from "./dough";

const recipe = { yieldUnits: 100, waterGrams: 2_000, items: [{ ingredientId: "flour", grams: 4_000 }] };

describe("doughSheet", () => {
  it("divides the night into equal doughs that fit in the mixer", () => {
    expect(doughSheet({ recipe }, 500, { mixerGrams: 20_000 })).toMatchObject({
      doughs: 2,
      unitsPerDough: 250,
      waterGrams: 5_000,
      items: [{ ingredientId: "flour", grams: 10_000 }],
    });
  });

  it("leaves what goes on top out of the mixer and of the raw piece", () => {
    const withCheese = {
      ...recipe,
      items: [...recipe.items, { ingredientId: "cheese", grams: 3_000, isTopping: true }],
    };
    expect(doughSheet({ recipe: withCheese }, 500, { mixerGrams: 20_000 })).toMatchObject({
      doughs: 2,
      items: [{ ingredientId: "flour", grams: 10_000 }],
      toppings: [{ ingredientId: "cheese", grams: 7_500 }],
      pieceGrams: { from: 58, to: 62 },
    });
  });

  it("accepts a raw piece up to 3% lighter or heavier", () => {
    expect(doughSheet({ recipe }, 100, { mixerGrams: 20_000 }).pieceGrams).toEqual({ from: 58, to: 62 });
  });
});
