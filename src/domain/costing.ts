import { findById, type Ingredient, type Product } from "./catalog";

export const MAX_PRICE_CENTS = 9_999_999;

export type RecipeCostLine = { ingredient: Ingredient; grams: number; costCents: number };

export type RecipeCost = {
  lines: RecipeCostLine[];
  batchCostCents: number;
  unitCostCents: number;
};

export function ingredientCostCents(ingredient: Ingredient, grams: number): number {
  return (ingredient.packPriceCents * grams) / ingredient.packGrams;
}

export function recipeCost(product: Product, ingredients: readonly Ingredient[]): RecipeCost {
  const lines = product.recipe.items.map(({ ingredientId, grams }) => {
    const ingredient = findById(ingredients, ingredientId);
    return { ingredient, grams, costCents: ingredientCostCents(ingredient, grams) };
  });
  const batchCostCents = lines.reduce((total, line) => total + line.costCents, 0);
  return { lines, batchCostCents, unitCostCents: batchCostCents / product.recipe.yieldUnits };
}

export function rawMaterialMargin(salePriceCents: number, unitCostCents: number): number | null {
  return salePriceCents > 0 ? (salePriceCents - unitCostCents) / salePriceCents : null;
}
