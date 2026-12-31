import { addDays, type IsoDate } from "./calendar";
import type { Ingredient } from "./catalog";
import type { ReportedDelivery } from "./history";
import { lastPlannedDate, planDeliveriesAfterRun, PLANNED_DELIVERY_DAYS, type PlanAdjustment } from "./planning";
import { quantitiesBeyond, totalGrams, type ProductQuantity } from "./production-run";
import {
  gramsAvailableOn,
  ingredientNeeds,
  suggestPurchases,
  usableGrams,
  usesInOrder,
  type Forecast,
  type IngredientNeed,
  type SuggestedPurchase,
} from "./purchasing";
import {
  customerInTheNight,
  isOpenToChanges,
  nightOf,
  replacedCustomer,
  withSpecialOrders,
  withUsualOrdersReplaced,
  type SpecialOrder,
} from "./special-order";

export type Supply =
  | { kind: "in-stock" }
  | { kind: "on-the-way"; ingredients: Ingredient[]; on: IsoDate; isLate: boolean }
  | { kind: "to-buy"; purchases: SuggestedPurchase[] }
  | { kind: "later"; from: IsoDate }
  | { kind: "in-production" }
  | { kind: "shipped"; missing: ProductQuantity[] };

export function supplyOf(order: SpecialOrder, forecast: Forecast): Supply {
  const { run, workDays, catalog } = forecast;
  if (!isOpenToChanges(order, run)) {
    if (run.stage !== "dispatched") return { kind: "in-production" };
    const ofTheCustomer = ({ customerId }: { customerId: string }) => customerId === customerInTheNight(order);
    const asked = replacedCustomer(order) === null ? order.items : run.orders.filter(ofTheCustomer);
    return { kind: "shipped", missing: quantitiesBeyond(asked, run.dispatched.filter(ofTheCustomer)) };
  }
  if (order.deliveryDate > lastPlannedDate(run, workDays))
    return { kind: "later", from: addDays(order.deliveryDate, -PLANNED_DELIVERY_DAYS) };

  const night = nightOf(order, forecast);
  const usedByTheNight = ({ nights }: IngredientNeed) =>
    totalGrams(nights.filter(({ productionDate }) => productionDate <= night));
  const notOnTheShelf = ingredientNeeds(forecast).filter(
    (need) => usesInOrder(order, need.ingredient, catalog.products) && usedByTheNight(need) > usableGrams(need),
  );
  const toBuy = notOnTheShelf.filter((need) => usedByTheNight(need) > need.availableGrams);
  if (toBuy.length > 0) return { kind: "to-buy", purchases: suggestPurchases(toBuy, forecast) };
  const on = notOnTheShelf
    .flatMap((need) => arrivalThatCovers(need, usedByTheNight(need)) ?? [])
    .toSorted()
    .at(-1);
  return on === undefined
    ? { kind: "in-stock" }
    : { kind: "on-the-way", ingredients: notOnTheShelf.map(({ ingredient }) => ingredient), on, isLate: on > night };
}

export type PlannedForecast = Forecast & {
  history: readonly ReportedDelivery[];
  planAdjustments: readonly PlanAdjustment[];
};

export function forecastWith(order: SpecialOrder, forecast: PlannedForecast): PlannedForecast {
  const { catalog, run, workDays, history, planAdjustments } = forecast;
  const { products } = catalog;
  const versions = [...forecast.specialOrders.filter(({ id }) => id === order.id), order];
  const specialOrders = [...forecast.specialOrders.filter(({ id }) => id !== order.id), order];
  return {
    ...forecast,
    specialOrders,
    run: withSpecialOrders(withUsualOrdersReplaced(run, specialOrders, versions), specialOrders, products),
    plannedDeliveries: planDeliveriesAfterRun({
      run,
      workDays,
      products,
      history,
      adjustments: planAdjustments,
      specialOrders,
    }),
  };
}

function arrivalThatCovers(need: IngredientNeed, grams: number): IsoDate | undefined {
  return need.arrivals
    .map(({ on }) => on)
    .toSorted()
    .find((day) => gramsAvailableOn(need, day) >= grams);
}
