import { findById, type Catalog, type Ingredient } from "./catalog";
import { PLANNED_DELIVERY_DAYS, type PlannedDelivery } from "./planning";
import { gramsOf, pickingList, recipeConsumption, type ProductionRun } from "./production-run";
import { orderedGrams, type Stock } from "./stock";

export type IngredientNeed = {
  ingredient: Ingredient;
  balanceGrams: number;
  orderedGrams: number;
  availableGrams: number;
  runGrams: number;
  pendingGrams: number;
  minimumGrams: number;
  spareGrams: number;
  missingGrams: number;
  packsToBuy: number;
};

type IngredientDemand = Omit<IngredientNeed, "availableGrams" | "spareGrams" | "missingGrams" | "packsToBuy">;

const PLANNING_PRECISION_GRAMS = 100;
const ROUNDING_DAYS = 0.1;

type StockCoverage = { lastingDays: number; neededDays: number };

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
    return needFrom({
      ingredient,
      balanceGrams: roundDownForPlanning(gramsOf(stock.balances, ingredient.id)),
      orderedGrams: orderedGrams(stock.openPurchases, ingredient),
      runGrams,
      pendingGrams,
      minimumGrams,
    });
  });
}

export function missingToPick({ catalog, run, stock }: Omit<Forecast, "plannedDeliveries">): Ingredient[] {
  if (run.stage !== "open") return [];
  return pickingList(run.orders, catalog)
    .filter(({ ingredientId, grams }) => grams > gramsOf(stock.balances, ingredientId))
    .map(({ ingredientId }) => findById(catalog.ingredients, ingredientId));
}

export function needWithBalance(need: IngredientNeed, balanceGrams: number): IngredientNeed {
  return needFrom({ ...need, balanceGrams: roundDownForPlanning(balanceGrams) });
}

function needFrom(demand: IngredientDemand): IngredientNeed {
  const availableGrams = demand.balanceGrams + demand.orderedGrams;
  const spareGrams = availableGrams - demand.pendingGrams - demand.minimumGrams;
  const missingGrams = Math.max(0, -spareGrams);
  const packsToBuy = Math.ceil(missingGrams / demand.ingredient.packGrams);
  return { ...demand, availableGrams, spareGrams, missingGrams, packsToBuy };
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
  const isEnough = need.packsToBuy === 0;
  return {
    neededDays,
    lastingDays: isEnough ? Math.max(lastingDays, neededDays) : Math.min(lastingDays, neededDays - 1),
  };
}

export function firstToRunOut(needs: readonly IngredientNeed[]): IngredientNeed[] {
  const daysLeft = (need: IngredientNeed) =>
    need.minimumGrams === 0 ? Number.MAX_VALUE : need.availableGrams / need.minimumGrams;
  return needs.toSorted((a, b) => Number(b.packsToBuy > 0) - Number(a.packsToBuy > 0) || daysLeft(a) - daysLeft(b));
}

export function purchasesCausedBy(before: Forecast, after: Forecast): IngredientNeed[] {
  const needsBefore = ingredientNeeds(before);
  return ingredientNeeds(after).filter(({ ingredient, packsToBuy }) => {
    const previous = needsBefore.find((need) => need.ingredient.id === ingredient.id);
    return packsToBuy > (previous?.packsToBuy ?? 0);
  });
}

export function purchaseCostCents(needs: readonly IngredientNeed[]): number {
  return needs.reduce((total, need) => total + need.packsToBuy * need.ingredient.packPriceCents, 0);
}
