import { bakeNights } from "./bake-nights";
import { addDays, firstProductionDateFrom, lastOrderDate, type IsoDate } from "./calendar";
import { findById, type Catalog, type Ingredient, type Supplier } from "./catalog";
import { ingredientCostCents } from "./costing";
import { PLANNED_DELIVERY_DAYS, type PlannedDelivery } from "./planning";
import { gramsOf, pickingList, recipeConsumption, totalGrams, type ProductionRun } from "./production-run";
import { arrivalsOf, type Arrival, type Stock } from "./stock";
import { CENTS_PER_REAL } from "./units";

type NightUse = { productionDate: IsoDate; deliveryDays: number; grams: number };

export type IngredientNeed = {
  ingredient: Ingredient;
  balanceGrams: number;
  arrivals: Arrival[];
  orderedGrams: number;
  availableGrams: number;
  nights: NightUse[];
  pendingGrams: number;
  minimumGrams: number;
  spareGrams: number;
  missingGrams: number;
  packsToBuy: number;
};

type IngredientDemand = Pick<IngredientNeed, "ingredient" | "balanceGrams" | "arrivals" | "nights" | "minimumGrams">;

export type SuggestedPurchase = {
  supplier: Supplier;
  needs: IngredientNeed[];
  neededOn: IsoDate;
  orderBy: IsoDate;
  isDueToday: boolean;
  isLate: boolean;
};

type WeekValue = { neededCents: number; coveredCents: number };

export type Forecast = {
  catalog: Pick<Catalog, "suppliers" | "products" | "ingredients">;
  run: ProductionRun;
  plannedDeliveries: readonly PlannedDelivery[];
  stock: Stock;
};

const PLANNING_PRECISION_GRAMS = 100;

export function ingredientNeeds({ catalog, run, plannedDeliveries, stock }: Forecast): IngredientNeed[] {
  const nights = bakeNights(run, plannedDeliveries, catalog.products).map(
    ({ productionDate, deliveryDates, deliveries }) => ({
      productionDate,
      deliveryDays: deliveryDates.length,
      consumption: recipeConsumption(
        productionDate === run.productionDate ? run.orders : deliveries.flatMap(({ quantities }) => quantities),
        catalog,
      ),
    }),
  );
  return catalog.ingredients.map((ingredient) => {
    const uses = nights.map(({ productionDate, deliveryDays, consumption }) => ({
      productionDate,
      deliveryDays,
      grams: roundForPlanning(gramsOf(consumption, ingredient.id)),
    }));
    return needFrom({
      ingredient,
      balanceGrams: roundDownForPlanning(gramsOf(stock.balances, ingredient.id)),
      arrivals: arrivalsOf(stock.openPurchases, ingredient),
      nights: uses.filter(({ productionDate }) => run.stage === "open" || productionDate > run.productionDate),
      minimumGrams: roundForPlanning(totalGrams(uses) / PLANNED_DELIVERY_DAYS),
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

function needFrom({ ingredient, balanceGrams, arrivals, nights, minimumGrams }: IngredientDemand): IngredientNeed {
  const orderedGrams = totalGrams(arrivals);
  const availableGrams = balanceGrams + orderedGrams;
  const pendingGrams = totalGrams(nights);
  const spareGrams = availableGrams - pendingGrams - minimumGrams;
  const missingGrams = Math.max(0, -spareGrams);
  return {
    ingredient,
    balanceGrams,
    arrivals,
    orderedGrams,
    availableGrams,
    nights,
    pendingGrams,
    minimumGrams,
    spareGrams,
    missingGrams,
    packsToBuy: Math.ceil(missingGrams / ingredient.packGrams),
  };
}

function roundForPlanning(grams: number): number {
  return Math.round(grams / PLANNING_PRECISION_GRAMS) * PLANNING_PRECISION_GRAMS;
}

function roundDownForPlanning(grams: number): number {
  return Math.floor(grams / PLANNING_PRECISION_GRAMS) * PLANNING_PRECISION_GRAMS;
}

export function neededDays({ nights }: IngredientNeed): number {
  return deliveryDaysOf(nights) + 1;
}

export function shelfDays({ nights, balanceGrams, pendingGrams, minimumGrams }: IngredientNeed): number | null {
  if (minimumGrams === 0) return null;
  const covered = nightsBeforeShortage(nights, () => balanceGrams);
  const daysAfterTheNights = Math.max(0, Math.floor((balanceGrams - pendingGrams) / minimumGrams));
  return deliveryDaysOf(covered) + daysAfterTheNights;
}

function firstShortNight({ nights, balanceGrams, arrivals }: IngredientNeed): IsoDate | undefined {
  const gramsOn = (night: IsoDate) => balanceGrams + totalGrams(arrivals.filter(({ on }) => on <= night));
  return nights[nightsBeforeShortage(nights, gramsOn).length]?.productionDate;
}

function nightsBeforeShortage(nights: readonly NightUse[], gramsOn: (night: IsoDate) => number): NightUse[] {
  const usedUntil = (index: number) => totalGrams(nights.slice(0, index + 1));
  const shortAt = nights.findIndex(({ productionDate }, index) => usedUntil(index) > gramsOn(productionDate));
  return nights.slice(0, shortAt === -1 ? nights.length : shortAt);
}

function deliveryDaysOf(nights: readonly NightUse[]): number {
  return nights.reduce((total, { deliveryDays }) => total + deliveryDays, 0);
}

export function firstToRunOut(needs: readonly IngredientNeed[]): IngredientNeed[] {
  const daysLeft = (need: IngredientNeed) => shelfDays(need) ?? Number.MAX_VALUE;
  return needs.toSorted((a, b) => Number(b.packsToBuy > 0) - Number(a.packsToBuy > 0) || daysLeft(a) - daysLeft(b));
}

export function suggestPurchases(
  needs: readonly IngredientNeed[],
  { catalog: { suppliers }, run: { productionDate } }: Pick<Forecast, "catalog" | "run">,
): SuggestedPurchase[] {
  const afterTheWindow = firstProductionDateFrom(addDays(productionDate, PLANNED_DELIVERY_DAYS));
  return suppliers
    .flatMap((supplier) => {
      const short = needs.filter(
        ({ ingredient, packsToBuy }) => ingredient.supplierId === supplier.id && packsToBuy > 0,
      );
      const [neededOn] = short.map((need) => firstShortNight(need) ?? afterTheWindow).toSorted();
      return neededOn
        ? [{ supplier, needs: short, neededOn, lastDate: lastOrderDate(neededOn, supplier.leadDays) }]
        : [];
    })
    .toSorted((a, b) => a.lastDate.localeCompare(b.lastDate))
    .map(({ lastDate, ...purchase }) => ({
      ...purchase,
      orderBy: lastDate < productionDate ? productionDate : lastDate,
      isDueToday: lastDate <= productionDate,
      isLate: lastDate < productionDate,
    }));
}

export function purchasesCausedBy(before: Forecast, after: Forecast): SuggestedPurchase[] {
  const needsBefore = ingredientNeeds(before);
  const caused = ingredientNeeds(after).filter(({ ingredient, packsToBuy }) => {
    const previous = needsBefore.find((need) => need.ingredient.id === ingredient.id);
    return packsToBuy > (previous?.packsToBuy ?? 0);
  });
  return suggestPurchases(caused, after);
}

export function purchaseCostCents(needs: readonly IngredientNeed[]): number {
  return needs.reduce((total, need) => total + need.packsToBuy * need.ingredient.packPriceCents, 0);
}

export function weekValue(needs: readonly IngredientNeed[]): WeekValue {
  let neededCents = 0;
  let coveredCents = 0;
  for (const { ingredient, availableGrams, pendingGrams, minimumGrams } of needs) {
    const neededGrams = pendingGrams + minimumGrams;
    neededCents += ingredientCostCents(ingredient, neededGrams);
    coveredCents += ingredientCostCents(ingredient, Math.min(availableGrams, neededGrams));
  }
  return {
    neededCents: Math.ceil(neededCents / CENTS_PER_REAL) * CENTS_PER_REAL,
    coveredCents: Math.floor(coveredCents / CENTS_PER_REAL) * CENTS_PER_REAL,
  };
}
