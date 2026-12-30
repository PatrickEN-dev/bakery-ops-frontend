import type { Catalog, Ingredient } from "./catalog";
import { PLANNED_DELIVERY_DAYS, type PlannedDelivery } from "./planning";
import { gramsOf, recipeConsumption, type ProductionRun } from "./production-run";
import { orderedGrams, type Stock } from "./stock";

export type IngredientNeed = {
  ingredient: Ingredient;
  balanceGrams: number;
  orderedGrams: number;
  availableGrams: number;
  runGrams: number;
  pendingGrams: number;
  minimumGrams: number;
  projectedGrams: number;
  missingGrams: number;
  packsToBuy: number;
};

const PLANNING_PRECISION_GRAMS = 100;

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
    const runGrams = roundForPlanning(gramsOf(runConsumption, ingredient.id));
    const windowGrams = runGrams + roundForPlanning(gramsOf(plannedConsumption, ingredient.id));
    const minimumGrams = roundForPlanning(windowGrams / PLANNED_DELIVERY_DAYS);
    const pendingGrams = run.stage === "open" ? windowGrams : windowGrams - runGrams;
    const balanceGrams = roundDownForPlanning(gramsOf(stock.balances, ingredient.id));
    const incomingGrams = orderedGrams(stock.openPurchases, ingredient);
    const availableGrams = balanceGrams + incomingGrams;
    const projectedGrams = availableGrams - pendingGrams;
    const missingGrams = Math.max(0, minimumGrams - projectedGrams);
    return {
      ingredient,
      balanceGrams,
      orderedGrams: incomingGrams,
      availableGrams,
      runGrams,
      pendingGrams,
      minimumGrams,
      projectedGrams,
      missingGrams,
      packsToBuy: Math.ceil(missingGrams / ingredient.packGrams),
    };
  });
}

function roundForPlanning(grams: number): number {
  return Math.round(grams / PLANNING_PRECISION_GRAMS) * PLANNING_PRECISION_GRAMS;
}

function roundDownForPlanning(grams: number): number {
  return Math.floor(grams / PLANNING_PRECISION_GRAMS) * PLANNING_PRECISION_GRAMS;
}

export function stockCoverage(need: IngredientNeed): StockCoverage | null {
  const averageDayGrams = need.minimumGrams;
  if (averageDayGrams === 0) return null;
  return {
    coveredDays: need.availableGrams / averageDayGrams,
    neededDays: (need.pendingGrams + need.minimumGrams) / averageDayGrams,
  };
}

export function purchaseCostCents(needs: readonly IngredientNeed[]): number {
  return needs.reduce((total, need) => total + need.packsToBuy * need.ingredient.packPriceCents, 0);
}
