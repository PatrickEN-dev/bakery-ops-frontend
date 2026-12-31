import { findById, type Catalog, type Ingredient, type Product, type Recipe } from "./catalog";
import type { IngredientQuantity } from "./production-run";

export const MAX_PRICE_CENTS = 9_999_999;

type RecipeCost = { batchCostCents: number; unitCostCents: number };

type UnitCostChange = { product: Product; costBeforeCents: number; costAfterCents: number };

type RawMaterialMargin = { marginCents: number; marginRate: number };

export function ingredientCostCents(ingredient: Ingredient, grams: number): number {
  return (ingredient.packPriceCents * grams) / ingredient.packGrams;
}

export function stockValueCents(balances: readonly IngredientQuantity[], ingredients: readonly Ingredient[]): number {
  return balances.reduce(
    (total, { ingredientId, grams }) => total + ingredientCostCents(findById(ingredients, ingredientId), grams),
    0,
  );
}

export function recipeCost(product: Product, ingredients: readonly Ingredient[]): RecipeCost {
  const batchCostCents = product.recipe.items.reduce(
    (total, { ingredientId, grams }) => total + ingredientCostCents(findById(ingredients, ingredientId), grams),
    0,
  );
  return { batchCostCents, unitCostCents: batchCostCents / product.recipe.yieldUnits };
}

export function doughGramsPerUnit({ items, waterGrams, yieldUnits }: Recipe): number {
  return items.reduce((total, { grams }) => total + grams, waterGrams) / yieldUnits;
}

export function unitCostChanges(
  products: readonly Product[],
  ingredientsBefore: readonly Ingredient[],
  ingredientsAfter: readonly Ingredient[],
): UnitCostChange[] {
  return products
    .map((product) => ({
      product,
      costBeforeCents: recipeCost(product, ingredientsBefore).unitCostCents,
      costAfterCents: recipeCost(product, ingredientsAfter).unitCostCents,
    }))
    .filter(({ costBeforeCents, costAfterCents }) => costBeforeCents !== costAfterCents);
}

export function rawMaterialMargin(salePriceCents: number, unitCostCents: number): RawMaterialMargin {
  const marginCents = salePriceCents - unitCostCents;
  return { marginCents, marginRate: marginCents / salePriceCents };
}

export function leastProfitableFirst({ products, ingredients }: Pick<Catalog, "products" | "ingredients">): Product[] {
  const rate = (product: Product) =>
    rawMaterialMargin(product.salePriceCents, recipeCost(product, ingredients).unitCostCents).marginRate;
  return products.toSorted((a, b) => rate(a) - rate(b));
}
