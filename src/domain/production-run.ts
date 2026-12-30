import type { IsoDate } from "./calendar";
import { findById, type Catalog, type Product } from "./catalog";

export type ProductQuantity = { productId: string; units: number };

export type CustomerQuantity = ProductQuantity & { customerId: string };

export type Order = CustomerQuantity & { originalUnits: number };

export type IngredientQuantity = { ingredientId: string; grams: number };

export type ProducedQuantity = ProductQuantity & { unitCostCents: number };

export type ProductionRun = { productionDate: IsoDate; orders: Order[] } & (
  | { stage: "open" }
  | { stage: "picked"; picked: IngredientQuantity[] }
  | { stage: "produced"; picked: IngredientQuantity[]; produced: ProducedQuantity[] }
  | {
      stage: "dispatched";
      picked: IngredientQuantity[];
      produced: ProducedQuantity[];
      dispatched: CustomerQuantity[];
    }
);

export const MAX_UNITS = 99_999;

const SCALE_PRECISION_GRAMS = 10;

export type RunLoss = ProductQuantity & { lossCents: number };

export function unitsOf(quantities: readonly ProductQuantity[], productId: string): number {
  return quantities.reduce(
    (total, quantity) => (quantity.productId === productId ? total + quantity.units : total),
    0,
  );
}

export function gramsOf(quantities: readonly IngredientQuantity[], ingredientId: string): number {
  return quantities.find((quantity) => quantity.ingredientId === ingredientId)?.grams ?? 0;
}

export function batchesFor(product: Product, units: number): number {
  return units / product.recipe.yieldUnits;
}

export function recipeConsumption(
  quantities: readonly ProductQuantity[],
  { products, ingredients }: Pick<Catalog, "products" | "ingredients">,
): IngredientQuantity[] {
  const gramsByIngredient = new Map(ingredients.map(({ id }) => [id, 0]));
  for (const { productId, units } of quantities) {
    const product = findById(products, productId);
    for (const { ingredientId, grams } of product.recipe.items) {
      const accumulated = gramsByIngredient.get(ingredientId) ?? 0;
      gramsByIngredient.set(ingredientId, accumulated + batchesFor(product, units) * grams);
    }
  }
  return Array.from(gramsByIngredient, ([ingredientId, grams]) => ({ ingredientId, grams }));
}

export function pickingList(
  quantities: readonly ProductQuantity[],
  catalog: Pick<Catalog, "products" | "ingredients">,
): IngredientQuantity[] {
  return recipeConsumption(quantities, catalog).map(({ ingredientId, grams }) => ({
    ingredientId,
    grams: Math.ceil(grams / SCALE_PRECISION_GRAMS) * SCALE_PRECISION_GRAMS,
  }));
}

export function pickingYield(
  picked: readonly IngredientQuantity[],
  produced: readonly ProductQuantity[],
  catalog: Pick<Catalog, "products" | "ingredients">,
): number | null {
  const pickedGrams = totalGrams(picked);
  return pickedGrams > 0 ? totalGrams(recipeConsumption(produced, catalog)) / pickedGrams : null;
}

export function dispatchBalance(
  produced: readonly ProductQuantity[],
  dispatched: readonly ProductQuantity[],
  productId: string,
): number {
  return unitsOf(produced, productId) - unitsOf(dispatched, productId);
}

export function runLosses(
  produced: readonly ProducedQuantity[],
  dispatched: readonly CustomerQuantity[],
): RunLoss[] {
  return produced.map(({ productId, unitCostCents }) => {
    const units = dispatchBalance(produced, dispatched, productId);
    return { productId, units, lossCents: units * unitCostCents };
  });
}

function totalGrams(quantities: readonly IngredientQuantity[]): number {
  return quantities.reduce((total, { grams }) => total + grams, 0);
}
