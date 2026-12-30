import { findById, type Catalog, type Ingredient, type Product } from "./catalog";

export const MAX_PRICE_CENTS = 9_999_999;

type RecipeCostLine = { ingredient: Ingredient; grams: number; costCents: number };

type RecipeCost = {
  lines: RecipeCostLine[];
  batchCostCents: number;
  unitCostCents: number;
};

type UnitCostChange = { product: Product; costBeforeCents: number; costAfterCents: number };

type RawMaterialMargin = { marginCents: number; marginRate: number };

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
