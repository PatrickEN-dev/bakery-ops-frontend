import { addDays, minutesAfterMidnightOf, type IsoDate } from "./calendar";
import { datesIn, type Period } from "./history";
import { STOP_CAUSES, stoppedMinutes, type OvenStop, type StopCause } from "./night-floor";
import { nightPath, nightYield, type RecipeDifference } from "./night-path";
import type { PastNight } from "./past-night";
import { routeOf, type Route } from "./plant";
import { quantitiesBeyond, type IngredientUse } from "./production-run";
import { toWholeReais } from "./units";

type NightAboveRecipes = { productionDate: IsoDate; difference: RecipeDifference; yieldRate: number };

export type AboveRecipes = { costCents: number; nights: NightAboveRecipes[]; ingredients: IngredientUse[] };

type OrdersOut = { orders: number; complete: number; departures: number; onTime: number };

type RouteOrders = OrdersOut & { route: Route };

export function nightsIn(nights: readonly PastNight[], period: Period): PastNight[] {
  const dates = datesIn(period);
  return nights.filter(({ run }) => dates.includes(run.productionDate));
}

export function aboveRecipes(pastNights: readonly PastNight[]): AboveRecipes {
  const nights = pastNights
    .flatMap(({ run }): NightAboveRecipes[] => {
      const { above } = nightPath(run);
      if (!above || toWholeReais(above.costCents) === 0) return [];
      return [{ productionDate: run.productionDate, difference: above, yieldRate: nightYield(run) ?? 0 }];
    })
    .toSorted((a, b) => b.difference.costCents - a.difference.costCents);
  const uses = nights.flatMap(({ difference: { costliest, others } }) => [costliest, ...others]);
  return {
    costCents: sumOf(nights, ({ difference }) => difference.costCents),
    nights,
    ingredients: [...new Set(uses.map(({ ingredientId }) => ingredientId))]
      .map((ingredientId) => {
        const own = uses.filter((use) => use.ingredientId === ingredientId);
        return {
          ingredientId,
          grams: sumOf(own, ({ grams }) => grams),
          costCents: sumOf(own, ({ costCents }) => costCents),
        };
      })
      .toSorted((a, b) => b.costCents - a.costCents),
  };
}

export function stopsByCause(stops: readonly OvenStop[]): { cause: StopCause; times: number; minutes: number }[] {
  return STOP_CAUSES.map((cause) => {
    const own = stops.filter((stop) => stop.cause === cause && stop.minutes !== null);
    return { cause, times: own.length, minutes: stoppedMinutes({ stops: own }) };
  })
    .filter(({ minutes }) => minutes > 0)
    .toSorted((a, b) => b.minutes - a.minutes);
}

export function completeOrders(nights: readonly PastNight[]): OrdersOut & { routes: RouteOrders[] } {
  const ofEachNight = nights.flatMap(ordersOfTheNight);
  const latestRoutes = new Map(ofEachNight.map(({ route }) => [route.id, route]));
  const routes = [...latestRoutes.values()]
    .map((route) => ({ route, ...totalOf(ofEachNight.filter((own) => own.route.id === route.id)) }))
    .toSorted((a, b) => a.route.leavesAt - b.route.leavesAt);
  return { ...totalOf(routes), routes };
}

function ordersOfTheNight({ run, floor, plant }: PastNight): RouteOrders[] {
  const ordered = run.orders.filter(({ units }) => units > 0);
  const customers = [...new Set(ordered.map(({ customerId }) => customerId))].map((customerId) => {
    const ofTheCustomer = (line: { customerId: string }) => line.customerId === customerId;
    const missing = quantitiesBeyond(ordered.filter(ofTheCustomer), run.dispatched.filter(ofTheCustomer));
    return { route: routeOf(plant, customerId), isComplete: missing.length === 0 };
  });
  const routes = new Map(customers.map(({ route }) => [route.id, route]));
  return [...routes.values()].map((route) => {
    const own = customers.filter((customer) => customer.route.id === route.id);
    const departures = floor.departures.filter(({ routeId }) => routeId === route.id);
    const onTime = departures.filter(
      ({ deliveryDate, at }) => minutesAfterMidnightOf(addDays(deliveryDate, -1), new Date(at)) <= route.leavesAt,
    );
    return {
      route,
      orders: own.length,
      complete: own.filter(({ isComplete }) => isComplete).length,
      departures: departures.length,
      onTime: onTime.length,
    };
  });
}

function totalOf(routes: readonly OrdersOut[]): OrdersOut {
  return {
    orders: sumOf(routes, ({ orders }) => orders),
    complete: sumOf(routes, ({ complete }) => complete),
    departures: sumOf(routes, ({ departures }) => departures),
    onTime: sumOf(routes, ({ onTime }) => onTime),
  };
}

function sumOf<Item>(items: readonly Item[], valueOf: (item: Item) => number): number {
  return items.reduce((total, item) => total + valueOf(item), 0);
}
