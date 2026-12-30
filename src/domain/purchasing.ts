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
const ROUNDING_DAYS = 0.1;

export type StockCoverage = { lastingDays: number; neededDays: number };

export type Forecast = {
  catalog: Pick<Catalog, "products" | "ingredients">;
  run: ProductionRun;
  plannedDeliveries: readonly PlannedDelivery[];
  stock: Stock;
};

export function ingredientNeeds({ catalog, run, plannedDeliveries, stock }: Forecast): IngredientNeed[] {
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
  const neededDays = Math.ceil((need.pendingGrams + need.minimumGrams) / averageDayGrams - ROUNDING_DAYS);
  const lastingDays = Math.floor(need.availableGrams / averageDayGrams);
  return { neededDays, lastingDays: need.packsToBuy > 0 ? Math.min(lastingDays, neededDays - 1) : lastingDays };
}

export function firstToRunOut(needs: readonly IngredientNeed[]): IngredientNeed[] {
  const daysLeft = (need: IngredientNeed) =>
    need.minimumGrams === 0 ? Number.MAX_VALUE : need.availableGrams / need.minimumGrams;
  return needs.toSorted(
    (a, b) => Number(b.packsToBuy > 0) - Number(a.packsToBuy > 0) || daysLeft(a) - daysLeft(b),
  );
}

export function purchasesCausedBy(
  before: readonly IngredientNeed[],
  after: readonly IngredientNeed[],
): IngredientNeed[] {
  return after.filter(({ ingredient, packsToBuy }) => {
    const previous = before.find((need) => need.ingredient.id === ingredient.id);
    return packsToBuy > (previous?.packsToBuy ?? 0);
  });
}

export function purchaseCostCents(needs: readonly IngredientNeed[]): number {
  return needs.reduce((total, need) => total + need.packsToBuy * need.ingredient.packPriceCents, 0);
}
