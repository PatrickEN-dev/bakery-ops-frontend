import { addDays, type IsoDate } from "./calendar";
import type { Ingredient } from "./catalog";
import { PLANNED_DELIVERY_DAYS } from "./planning";
import { quantitiesBeyond, totalGrams, type ProductQuantity } from "./production-run";
import {
  ingredientNeeds,
  suggestPurchases,
  usesInOrder,
  type Forecast,
  type IngredientNeed,
  type SuggestedPurchase,
} from "./purchasing";
import { isOpenToChanges, nightOf, withSpecialOrders, type SpecialOrder } from "./special-order";

export type Supply =
  | { kind: "in-stock" }
  | { kind: "on-the-way"; ingredients: Ingredient[]; on: IsoDate; isLate: boolean }
  | { kind: "to-buy"; purchases: SuggestedPurchase[] }
  | { kind: "later"; from: IsoDate }
  | { kind: "in-production" }
  | { kind: "shipped"; missing: ProductQuantity[] };

export function supplyOf(order: SpecialOrder, forecast: Forecast): Supply {
  const { run, catalog } = forecast;
  if (!isOpenToChanges(order, run)) {
    if (run.stage !== "dispatched") return { kind: "in-production" };
    const shipped = run.dispatched.filter(({ customerId }) => customerId === order.id);
    return { kind: "shipped", missing: quantitiesBeyond(order.items, shipped) };
  }
  const from = addDays(order.deliveryDate, -PLANNED_DELIVERY_DAYS);
  if (from > run.productionDate) return { kind: "later", from };

  const night = nightOf(order);
  const usedByTheNight = ({ nights }: IngredientNeed) =>
    totalGrams(nights.filter(({ productionDate }) => productionDate <= night));
  const notOnTheShelf = ingredientNeeds(forecast).filter(
    (need) => usesInOrder(order, need.ingredient, catalog.products) && usedByTheNight(need) > need.balanceGrams,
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

export function forecastWith(order: SpecialOrder, forecast: Forecast): Forecast {
  const specialOrders = [...forecast.specialOrders.filter(({ id }) => id !== order.id), order];
  return {
    ...forecast,
    specialOrders,
    run: withSpecialOrders(forecast.run, specialOrders, forecast.catalog.products),
  };
}

function arrivalThatCovers({ balanceGrams, arrivals }: IngredientNeed, grams: number): IsoDate | undefined {
  const availableOn = (day: IsoDate) => balanceGrams + totalGrams(arrivals.filter(({ on }) => on <= day));
  return arrivals
    .map(({ on }) => on)
    .toSorted()
    .find((day) => availableOn(day) >= grams);
}
