import type { Catalog, Ingredient } from "./catalog";
import { PLANNED_DELIVERY_DAYS, type PlannedDelivery } from "./planning";
import { gramsOf, recipeConsumption, type ProductionRun } from "./production-run";
import { orderedGrams, type Stock } from "./stock";

export type IngredientNeed = {
  ingredient: Ingredient;
  balanceGrams: number;
  orderedGrams: number;
  runGrams: number;
  pendingGrams: number;
  minimumGrams: number;
  projectedGrams: number;
  packsToBuy: number;
};

export type StockCoverage = { coveredDays: number; neededDays: number };

type NeedsInput = {
  catalog: Pick<Catalog, "products" | "ingredients">;
  run: ProductionRun;
  plannedDeliveries: readonly PlannedDelivery[];
  stock: Stock;
};

export function ingredientNeeds({ catalog, run, plannedDeliveries, stock }: NeedsInput): IngredientNeed[] {
  const runConsumption = recipeConsumption(run.orders, catalog);
  const plannedConsumption = recipeConsumption(
    plannedDeliveries.flatMap(({ quantities }) => quantities),
    catalog,
  );
  return catalog.ingredients.map((ingredient) => {
    const runGrams = gramsOf(runConsumption, ingredient.id);
    const windowGrams = runGrams + gramsOf(plannedConsumption, ingredient.id);
    const minimumGrams = windowGrams / PLANNED_DELIVERY_DAYS;
    const pendingGrams = run.stage === "open" ? windowGrams : windowGrams - runGrams;
    const balanceGrams = gramsOf(stock.balances, ingredient.id);
    const incomingGrams = orderedGrams(stock.openPurchases, ingredient);
    const projectedGrams = balanceGrams + incomingGrams - pendingGrams;
    const missingGrams = Math.max(0, minimumGrams - projectedGrams);
    return {
      ingredient,
      balanceGrams,
      orderedGrams: incomingGrams,
      runGrams,
      pendingGrams,
      minimumGrams,
      projectedGrams,
      packsToBuy: Math.ceil(missingGrams / ingredient.packGrams),
    };
  });
}

export function stockCoverage(need: IngredientNeed): StockCoverage | null {
  const averageDayGrams = need.minimumGrams;
  if (averageDayGrams === 0) return null;
  return {
    coveredDays: (need.balanceGrams + need.orderedGrams) / averageDayGrams,
    neededDays: (need.pendingGrams + need.minimumGrams) / averageDayGrams,
  };
}

export function purchaseCostCents(needs: readonly IngredientNeed[]): number {
  return needs.reduce((total, need) => total + need.packsToBuy * need.ingredient.packPriceCents, 0);
}
