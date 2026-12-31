import { firstProductionDateFrom, minutesAfterMidnightOf, type IsoDate, type WorkDays } from "./calendar";
import type { Catalog } from "./catalog";
import { departureOf } from "./departure";
import { datesIn, type Period } from "./history";
import {
  ovenStoppedMinutes,
  ovenStopSpans,
  spansOfOven,
  STOP_CAUSES,
  type NightStop,
  type StopCause,
} from "./night-floor";
import { nightPath, nightYield, type RecipeDifference } from "./night-path";
import {
  minutesLateOnTheRoad,
  punctuality,
  racksOfNight,
  restSpread,
  type PastNight,
  type RackOfNight,
} from "./past-night";
import { PICKUP, routeOf, type Route } from "./plant";
import {
  catalogOfNight,
  quantitiesBeyond,
  summarizeRunLosses,
  totalUnits,
  unitsOf,
  type IngredientUse,
  type ProductQuantity,
} from "./production-run";
import { shareOf, wholeShareOf } from "./share";
import { toWholeReais } from "./units";

type NightAboveRecipes = { productionDate: IsoDate; difference: RecipeDifference; yieldRate: number };

export type AboveRecipes = { costCents: number; nights: NightAboveRecipes[]; ingredients: IngredientUse[] };

type OrdersOut = {
  orders: number;
  complete: number;
  departures: number;
  onTime: number;
  notRecorded: number;
  followed: number;
  completeOnTime: number;
};

type RouteOrders = OrdersOut & { route: Route };

type ScoreName = "oven-use" | "racks-on-time" | "oven-stopped" | "cold-rest" | "orders-on-time" | "made";

type Target = { unit: "share" | "minutes"; target: number };

export type Score = Target & { name: ScoreName; value: number | null; isReached: boolean; nights: number };

export type Scoreboard = {
  scores: Score[];
  measured: number;
  reached: number;
  writtenNights: number;
  ovenUse: { running: number; pace: number; goodBread: number };
  racks: { written: number; onTime: number };
};

type OvenTime = { minutes: number; running: number; planned: number; good: number; made: number };

const TARGETS: Record<ScoreName, Target> = {
  "oven-use": { unit: "share", target: 0.75 },
  "racks-on-time": { unit: "share", target: 0.9 },
  "oven-stopped": { unit: "minutes", target: 15 },
  "cold-rest": { unit: "minutes", target: 30 },
  "orders-on-time": { unit: "share", target: 0.98 },
  made: { unit: "share", target: 0.95 },
};
const LEAST_SHARE_WRITTEN = 0.5;

export function nightsIn(nights: readonly PastNight[], period: Period): PastNight[] {
  const dates = datesIn(period);
  return nights.filter(({ run }) => dates.includes(run.productionDate));
}

export function countNightsWorked(
  nights: readonly PastNight[],
  period: Period,
  workDays: WorkDays,
  productionDate: IsoDate,
): number {
  const worked = datesIn(period).filter(
    (date) => date < productionDate && firstProductionDateFrom(date, workDays) === date,
  );
  return new Set([...worked, ...nightsIn(nights, period).map(({ run }) => run.productionDate)]).size;
}

export function nightThatDelivered(nights: readonly PastNight[], deliveryDate: IsoDate): PastNight | undefined {
  return nights.find(({ run }) => run.deliveryDates.includes(deliveryDate));
}

export function lossStillToCount(
  nights: readonly PastNight[],
  { lastDate }: Period,
): { productionDate: IsoDate; lossCents: number } | null {
  const last = nights.at(-1);
  if (!last || last.run.deliveryDates.every((date) => date <= lastDate)) return null;
  const { productionDate, produced, dispatched, losses } = last.run;
  const { lossCents } = summarizeRunLosses(produced, dispatched, losses);
  return lossCents > 0 ? { productionDate, lossCents } : null;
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

export function stopsByCause(stops: readonly NightStop[]): { cause: StopCause; times: number; minutes: number }[] {
  return STOP_CAUSES.map((cause) => {
    const own = stops.filter((stop) => stop.cause === cause && stop.minutes !== null);
    return { cause, times: own.length, minutes: sumOf(own, ({ minutes }) => minutes ?? 0) };
  })
    .filter(({ minutes }) => minutes > 0)
    .toSorted((a, b) => b.minutes - a.minutes);
}

export function scoreboard(
  nights: readonly PastNight[],
  catalog: Pick<Catalog, "products" | "ingredients">,
  deliveredUntil: IsoDate,
): Scoreboard {
  const withRacks = nights.map((night) => ({
    night,
    racks: racksOfNight(night, catalogOfNight(night.run, catalog).products),
  }));
  const written = withRacks.filter(({ racks }) => hasOvenTimes(racks));
  const ovenTimes = written.map(({ night, racks }) => ovenTimeOf(night, racks));
  const { minutes, running, planned, good, made } = totalTimeOf(ovenTimes);
  const punctualities = written.map(({ racks }) => punctuality(racks));
  const racks = {
    written: sumOf(punctualities, (own) => own.written),
    onTime: sumOf(punctualities, (own) => own.onTime),
  };
  const stopped = withRacks
    .filter((one) => written.includes(one) || ovenStoppedMinutes(one.night.floor) > 0)
    .map(({ night }) => ovenStoppedMinutes(night.floor));
  const rests = withRacks.flatMap((one) => (hasRestTimes(one.racks) ? (restSpread(one.racks) ?? []) : []));
  const followed = nights
    .map((night) => totalOf(ordersOfTheNight(night, deliveredUntil)))
    .filter((orders) => orders.followed > 0);
  const plans = nights.map(planOfTheNight).filter(({ asked }) => asked > 0);
  const scores = [
    scoreOf("oven-use", shareOrNothing(planned * good, minutes * made), ovenTimes.length),
    scoreOf("racks-on-time", shareOrNothing(racks.onTime, racks.written), written.length),
    scoreOf("oven-stopped", averageMinutes(stopped), stopped.length),
    scoreOf("cold-rest", averageMinutes(rests.map(({ deviation }) => deviation)), rests.length),
    scoreOf(
      "orders-on-time",
      shareOrNothing(
        sumOf(followed, ({ completeOnTime }) => completeOnTime),
        sumOf(followed, (orders) => orders.followed),
      ),
      followed.length,
    ),
    scoreOf(
      "made",
      shareOrNothing(
        sumOf(plans, (plan) => plan.made),
        sumOf(plans, ({ asked }) => asked),
      ),
      plans.length,
    ),
  ];
  return {
    scores,
    measured: scores.filter(({ value }) => value !== null).length,
    reached: scores.filter(({ isReached }) => isReached).length,
    writtenNights: written.length,
    ovenUse: {
      running: wholeShareOf(running, minutes),
      pace: wholeShareOf(planned, running),
      goodBread: wholeShareOf(good, made),
    },
    racks,
  };
}

export function completeOrders(
  nights: readonly PastNight[],
  deliveredUntil: IsoDate,
): OrdersOut & { routes: RouteOrders[] } {
  const ofEachNight = nights.flatMap((night) => ordersOfTheNight(night, deliveredUntil));
  const latestRoutes = new Map(ofEachNight.map(({ route }) => [route.id, route]));
  const routes = [...latestRoutes.values()]
    .map((route) => ({ route, ...totalOf(ofEachNight.filter((own) => own.route.id === route.id)) }))
    .toSorted((a, b) => a.route.leavesAt - b.route.leavesAt);
  return { ...totalOf(routes), routes };
}

function ordersOfTheNight({ run, floor, plant }: PastNight, deliveredUntil: IsoDate): RouteOrders[] {
  const ordered = run.orders.filter(({ units }) => units > 0);
  const customers = [...new Set(ordered.map(({ customerId }) => customerId))].map((customerId) => {
    const ofTheCustomer = (line: { customerId: string }) => line.customerId === customerId;
    const missing = quantitiesBeyond(ordered.filter(ofTheCustomer), run.dispatched.filter(ofTheCustomer));
    return { route: routeOf(plant, customerId), isComplete: missing.length === 0 };
  });
  const routes = new Map(customers.map(({ route }) => [route.id, route]));
  return [...routes.values()].map((route) => {
    const own = customers.filter((customer) => customer.route.id === route.id);
    const complete = own.filter(({ isComplete }) => isComplete).length;
    const departures = floor.departures.filter(({ routeId }) => routeId === route.id);
    const onTime = departures.filter((departure) => minutesLateOnTheRoad(departure, plant) === 0);
    const due = route.id === PICKUP ? [] : run.deliveryDates.filter((date) => date <= deliveredUntil);
    const notRecorded = due.filter((date) => departureOf(floor.departures, route.id, date) === null).length;
    const isFollowed = departures.length > 0 && notRecorded === 0;
    return {
      route,
      orders: own.length,
      complete,
      departures: departures.length,
      onTime: onTime.length,
      notRecorded,
      followed: isFollowed ? own.length : 0,
      completeOnTime: isFollowed && onTime.length === departures.length ? complete : 0,
    };
  });
}

function hasOvenTimes(racks: readonly RackOfNight[]): boolean {
  const { total, written } = punctuality(racks);
  return written > 0 && shareOf(written, total) >= LEAST_SHARE_WRITTEN;
}

function hasRestTimes(racks: readonly RackOfNight[]): boolean {
  const resting = racks.filter(({ cart, isLost }) => cart.baking.restsInTheCold && !isLost);
  const written = resting.filter(({ restMinutes }) => restMinutes !== null);
  return shareOf(written.length, resting.length) >= LEAST_SHARE_WRITTEN;
}

function ovenTimeOf({ run, floor, plant }: PastNight, racks: readonly RackOfNight[]): OvenTime {
  const baked = racks.flatMap(({ cart, readings }) => {
    const reading = readings.find(({ step }) => step === "baked");
    return reading ? [{ cart, outAt: minutesAfterMidnightOf(run.productionDate, new Date(reading.at)) }] : [];
  });
  const from = Math.min(...baked.map(({ cart, outAt }) => outAt - cart.baking.minutes));
  const to = Math.max(...baked.map(({ outAt }) => outAt)) + plant.changeMinutes;
  const plannedFrom = Math.min(...baked.map(({ cart }) => cart.inAt));
  const plannedTo = Math.max(...baked.map(({ cart }) => cart.outAt)) + plant.changeMinutes;
  const stops = ovenStopSpans(floor);
  const stopsOfEachOven = Array.from({ length: plant.ovens }, (_, index) => spansOfOven(stops, index + 1)).flat();
  const stopped = sumOf(stopsOfEachOven, (stop) => Math.max(0, Math.min(stop.to, to) - Math.max(stop.from, from)));
  const minutes = (to - from) * plant.ovens;
  const running = Math.max(0, minutes - stopped);
  const isBaked = ({ productId }: ProductQuantity) => racks.some(({ cart }) => cart.productId === productId);
  const good = totalUnits(run.produced.filter(isBaked));
  return {
    minutes,
    running,
    planned: Math.min((plannedTo - plannedFrom) * plant.ovens, running),
    good,
    made: good + totalUnits((run.losses ?? []).filter(isBaked)),
  };
}

function totalTimeOf(times: readonly OvenTime[]): OvenTime {
  return {
    minutes: sumOf(times, ({ minutes }) => minutes),
    running: sumOf(times, ({ running }) => running),
    planned: sumOf(times, ({ planned }) => planned),
    good: sumOf(times, ({ good }) => good),
    made: sumOf(times, ({ made }) => made),
  };
}

function planOfTheNight({ run }: PastNight): { asked: number; made: number } {
  const productIds = [...new Set(run.orders.map(({ productId }) => productId))];
  return {
    asked: totalUnits(run.orders),
    made: sumOf(productIds, (productId) => Math.min(unitsOf(run.orders, productId), unitsOf(run.produced, productId))),
  };
}

function scoreOf(name: ScoreName, value: number | null, nights: number): Score {
  const { unit, target } = TARGETS[name];
  return { name, unit, target, value, nights, isReached: value !== null && reaches(name, value) };
}

function reaches(name: ScoreName, value: number): boolean {
  const { unit, target } = TARGETS[name];
  if (unit === "share") return value >= target;
  return name === "oven-stopped" ? value < target : value <= target;
}

function shareOrNothing(part: number, total: number): number | null {
  return total > 0 ? wholeShareOf(part, total) : null;
}

function averageMinutes(minutes: readonly number[]): number | null {
  return minutes.length > 0 ? Math.ceil(sumOf(minutes, (one) => one) / minutes.length) : null;
}

function totalOf(routes: readonly OrdersOut[]): OrdersOut {
  return {
    orders: sumOf(routes, ({ orders }) => orders),
    complete: sumOf(routes, ({ complete }) => complete),
    departures: sumOf(routes, ({ departures }) => departures),
    onTime: sumOf(routes, ({ onTime }) => onTime),
    notRecorded: sumOf(routes, ({ notRecorded }) => notRecorded),
    followed: sumOf(routes, ({ followed }) => followed),
    completeOnTime: sumOf(routes, ({ completeOnTime }) => completeOnTime),
  };
}

function sumOf<Item>(items: readonly Item[], valueOf: (item: Item) => number): number {
  return items.reduce((total, item) => total + valueOf(item), 0);
}
