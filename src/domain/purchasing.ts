import { bakeNights, type NightPlan } from "./bake-nights";
import { lastOrderDate, type IsoDate, type WorkDays } from "./calendar";
import { findById, usesIngredient, type Catalog, type Ingredient, type Product, type Supplier } from "./catalog";
import { ingredientCostCents } from "./costing";
import { unusedLots, type UnusedLot } from "./lots";
import { lastPlannedDate, plannedDeliveryDates } from "./planning";
import {
  gramsOf,
  pickingList,
  recipeConsumption,
  roundUpToScale,
  totalGrams,
  type ProductionRun,
} from "./production-run";
import type { SpecialOrder } from "./special-order";
import { arrivalsOf, type Arrival, type Stock } from "./stock";
import { CENTS_PER_REAL, toWholeReais } from "./units";

type NightUse = { productionDate: IsoDate; deliveryDays: number; grams: number };

export type IngredientNeed = {
  ingredient: Ingredient;
  balanceGrams: number;
  unused: UnusedLot[];
  unusedGrams: number;
  arrivals: Arrival[];
  orderedGrams: number;
  availableGrams: number;
  nights: NightUse[];
  pendingGrams: number;
  bookedGrams: number;
  bookedBy: SpecialOrder[];
  minimumGrams: number;
  spareGrams: number;
  missingGrams: number;
  packsToBuy: number;
};

type IngredientDemand = Pick<
  IngredientNeed,
  | "ingredient"
  | "balanceGrams"
  | "unused"
  | "unusedGrams"
  | "arrivals"
  | "nights"
  | "bookedGrams"
  | "bookedBy"
  | "minimumGrams"
>;

export type SuggestedPurchase = {
  supplier: Supplier;
  needs: IngredientNeed[];
  neededOn: IsoDate;
  orderBy: IsoDate;
  isDueToday: boolean;
  isLate: boolean;
};

export type LateArrival = { productionDate: IsoDate; ingredients: Ingredient[] };

type WeekValue = { neededCents: number; coveredCents: number };

export type Forecast = NightPlan & {
  catalog: Pick<Catalog, "suppliers" | "products" | "ingredients">;
  stock: Stock;
  workDays: WorkDays;
};

const PLANNING_PRECISION_GRAMS = 100;
const AFTER_EVERY_NIGHT = "9999-12-31";

export function ingredientNeeds(forecast: Forecast): IngredientNeed[] {
  const { catalog, run, workDays, specialOrders, stock } = forecast;
  const plannedDays = run.deliveryDates.length + plannedDeliveryDates(run, workDays).length;
  const lastPlanned = lastPlannedDate(run, workDays);
  const nights = bakeNights(forecast).map((night) => ({
    ...night,
    isPending: run.stage === "open" || night.productionDate > run.productionDate,
    regularUse: recipeConsumption(night.regular, catalog),
    bookedUse: recipeConsumption(night.booked, catalog),
  }));
  const pendingDeliveries = nights.flatMap(({ isPending, deliveryDates }) => (isPending ? deliveryDates : []));
  const pendingOrders = specialOrders.filter(({ deliveryDate }) => pendingDeliveries.includes(deliveryDate));
  return catalog.ingredients.map((ingredient) => {
    const uses = nights.map(({ productionDate, deliveryDates, isPending, regularUse, bookedUse }) => {
      const regularGrams = gramsOf(regularUse, ingredient.id);
      const bookedGrams = gramsOf(bookedUse, ingredient.id);
      return {
        isPending,
        regular: { grams: roundForPlanning(regularGrams) },
        booked: { grams: roundForPlanning(bookedGrams) },
        night: {
          productionDate,
          deliveryDays: deliveryDates.length,
          grams: roundForPlanning(regularGrams + bookedGrams),
        },
      };
    });
    const pendingUses = uses.filter(({ isPending }) => isPending);
    const pendingNights = pendingUses.map(({ night }) => night);
    const minimumGrams = roundForPlanning(totalGrams(uses.map(({ regular }) => regular)) / plannedDays);
    const ownLots = stock.lots.filter(({ ingredientId }) => ingredientId === ingredient.id);
    const unused = unusedLots(ownLots, { nights: pendingNights, minimumGrams }, run.productionDate, lastPlanned);
    return needFrom({
      ingredient,
      balanceGrams: roundDownForPlanning(gramsOf(stock.balances, ingredient.id)),
      unused,
      unusedGrams: roundForPlanning(totalGrams(unused)),
      arrivals: arrivalsOf(stock.openPurchases, ingredient),
      nights: pendingNights,
      bookedGrams: totalGrams(pendingUses.map(({ booked }) => booked)),
      bookedBy: pendingOrders.filter((order) => usesInOrder(order, ingredient, catalog.products)),
      minimumGrams,
    });
  });
}

export function usesInOrder(
  { items }: Pick<SpecialOrder, "items">,
  { id }: Ingredient,
  products: readonly Product[],
): boolean {
  return items.some(({ productId, units }) => units > 0 && usesIngredient(findById(products, productId), id));
}

export function isOnlyForSpecialOrders({ bookedGrams, minimumGrams }: IngredientNeed): boolean {
  return bookedGrams > 0 && minimumGrams === 0;
}

export function missingToPick({ catalog, run, stock }: Pick<Forecast, "catalog" | "run" | "stock">): Ingredient[] {
  if (run.stage !== "open") return [];
  return pickingList(run.orders, catalog)
    .filter(({ ingredientId, grams }) => grams > gramsOf(stock.balances, ingredientId))
    .map(({ ingredientId }) => findById(catalog.ingredients, ingredientId));
}

export function needWithBalance(need: IngredientNeed, balanceGrams: number): IngredientNeed {
  const counted = roundDownForPlanning(balanceGrams);
  const takenGrams = Math.max(0, need.balanceGrams - counted);
  return needFrom({ ...need, balanceGrams: counted, unusedGrams: Math.max(0, need.unusedGrams - takenGrams) });
}

export function usableGrams({
  balanceGrams,
  unusedGrams,
}: Pick<IngredientNeed, "balanceGrams" | "unusedGrams">): number {
  return Math.max(0, balanceGrams - unusedGrams);
}

function needFrom(demand: IngredientDemand): IngredientNeed {
  const { ingredient, arrivals, nights, minimumGrams } = demand;
  const orderedGrams = totalGrams(arrivals);
  const availableGrams = usableGrams(demand) + orderedGrams;
  const pendingGrams = totalGrams(nights);
  const spareGrams = availableGrams - pendingGrams - minimumGrams;
  const missingGrams = Math.max(0, -spareGrams);
  return {
    ...demand,
    orderedGrams,
    availableGrams,
    pendingGrams,
    spareGrams,
    missingGrams,
    packsToBuy: Math.ceil(missingGrams / ingredient.packGrams),
  };
}

function roundForPlanning(grams: number): number {
  return Math.ceil(roundUpToScale(grams) / PLANNING_PRECISION_GRAMS) * PLANNING_PRECISION_GRAMS;
}

function roundDownForPlanning(grams: number): number {
  return Math.floor(grams / PLANNING_PRECISION_GRAMS) * PLANNING_PRECISION_GRAMS;
}

export function neededDays({ nights }: IngredientNeed): number {
  return deliveryDaysOf(nights) + 1;
}

export function shelfDays(need: IngredientNeed): number | null {
  const { nights, pendingGrams, minimumGrams } = need;
  if (minimumGrams === 0) return null;
  const [shortOn = AFTER_EVERY_NIGHT] = shortNights({ ...need, arrivals: [] });
  const covered = nights.filter(({ productionDate }) => productionDate < shortOn);
  const daysAfterTheNights = Math.max(0, Math.floor((usableGrams(need) - pendingGrams) / minimumGrams));
  return deliveryDaysOf(covered) + daysAfterTheNights;
}

export function gramsAvailableOn(need: IngredientNeed, day: IsoDate): number {
  return usableGrams(need) + totalGrams(need.arrivals.filter(({ on }) => on <= day));
}

function shortNights(need: IngredientNeed): IsoDate[] {
  const { nights } = need;
  const usedUntil = (index: number) => totalGrams(nights.slice(0, index + 1));
  return nights
    .map(({ productionDate }) => productionDate)
    .filter((night, index) => usedUntil(index) > gramsAvailableOn(need, night));
}

function deliveryDaysOf(nights: readonly NightUse[]): number {
  return nights.reduce((total, { deliveryDays }) => total + deliveryDays, 0);
}

export function firstToRunOut(needs: readonly IngredientNeed[]): IngredientNeed[] {
  const daysLeft = (need: IngredientNeed) => shelfDays(need) ?? Number.MAX_VALUE;
  const shortOn = (need: IngredientNeed) => shortNights(need)[0] ?? AFTER_EVERY_NIGHT;
  return needs.toSorted(
    (a, b) =>
      Number(b.packsToBuy > 0) - Number(a.packsToBuy > 0) ||
      Number(b.unused.length > 0) - Number(a.unused.length > 0) ||
      shortOn(a).localeCompare(shortOn(b)) ||
      daysLeft(a) - daysLeft(b),
  );
}

export function lateArrivals(
  needs: readonly IngredientNeed[],
  { productionDate: tonight }: Pick<ProductionRun, "productionDate">,
): LateArrival[] {
  const late = needs.flatMap((need) => {
    const productionDate = shortNights(need).find((night) => night > tonight);
    return productionDate && need.packsToBuy === 0 ? [{ productionDate, ingredient: need.ingredient }] : [];
  });
  const nights = [...new Set(late.map(({ productionDate }) => productionDate))].toSorted();
  return nights.map((night) => ({
    productionDate: night,
    ingredients: late.filter(({ productionDate }) => productionDate === night).map(({ ingredient }) => ingredient),
  }));
}

export function suggestPurchases(
  needs: readonly IngredientNeed[],
  { catalog: { suppliers }, run, workDays }: Pick<Forecast, "catalog" | "run" | "workDays">,
): SuggestedPurchase[] {
  const { productionDate } = run;
  const afterThePlan = lastPlannedDate(run, workDays);
  return suppliers
    .flatMap((supplier) => {
      const short = needs.filter(
        ({ ingredient, packsToBuy }) => ingredient.supplierId === supplier.id && packsToBuy > 0,
      );
      const [neededOn] = short.map((need) => shortNights(need)[0] ?? afterThePlan).toSorted();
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
  const wholeNeededCents = toWholeReais(neededCents);
  if (coveredCents >= neededCents) return { neededCents: wholeNeededCents, coveredCents: wholeNeededCents };
  return {
    neededCents: wholeNeededCents,
    coveredCents: Math.min(toWholeReais(coveredCents), wholeNeededCents - CENTS_PER_REAL),
  };
}
