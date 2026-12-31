import { isInTheCold, waitsForTheOven, type CartOnTheFloor } from "./carts-on-the-floor";
import { minutesAfterMidnightOf } from "./calendar";
import { packingTimes } from "./cart-times";
import { inTheColdBy } from "./dough-plan";
import type { NightFloor } from "./night-floor";
import { lateRoutes } from "./oven-program";
import { MINUTES_PER_HOUR, type Plant, type Route } from "./plant";
import type { ProductionRun } from "./production-run";

export const LATE_FROM_MINUTES = 15;
const COLD_ROOM_CHECK_MINUTES = 120;
const NIGHT_OPENS_AT = 12 * MINUTES_PER_HOUR;

type LateRoute = { route: Route; minutes: number };

export type NightDelay = { cart: { number: number; minutes: number } | null; routes: LateRoute[] };

export type OverdueRecords = { step: "dough" | "baked"; carts: number; since: number; isNothingWritten: boolean };

type Cooling = { count: number; units: number; oldestMinutes: number; isTooLong: boolean; freeRacks: number };

export function hasNothingWritten(carts: readonly CartOnTheFloor[]): boolean {
  return carts.every(({ doughAt, bakedAt }) => doughAt === null && bakedAt === null);
}

export function hasOvenStarted({ carts }: Pick<NightFloor, "carts">): boolean {
  return carts.some(({ readings }) => readings.some(({ step }) => step === "baked"));
}

export function nightDelay(
  { stage, deliveryDates }: Pick<ProductionRun, "stage" | "deliveryDates">,
  carts: readonly CartOnTheFloor[],
  plant: Plant,
  floor: NightFloor,
  now: number,
): NightDelay {
  const clock = stage === "picked" && carts.some(({ bakedAt }) => bakedAt !== null) ? now : null;
  if (clock === null && carts.every(({ delayMinutes }) => delayMinutes === 0)) return { cart: null, routes: [] };
  const hasLeft = ({ id }: Route) =>
    floor.departures.some(({ routeId, deliveryDate }) => routeId === id && deliveryDate === deliveryDates[0]);
  return {
    cart: clock === null ? null : lateCart(carts, clock),
    routes: lateRoutes(expectedCarts(carts, clock), plant).filter(({ route }) => !hasLeft(route)),
  };
}

export function overdueRecords(
  { stage }: Pick<ProductionRun, "stage">,
  carts: readonly CartOnTheFloor[],
  { doughs: writtenDoughs }: Pick<NightFloor, "doughs">,
  now: number,
): OverdueRecords | null {
  if (stage !== "picked") return null;
  const waiting = carts.filter(waitsForTheOven);
  const isNothingWritten = writtenDoughs.length === 0 && hasNothingWritten(carts);
  const overdue = (step: OverdueRecords["step"], dueTimes: readonly number[]): OverdueRecords | null => {
    const late = dueTimes.filter((dueAt) => now - dueAt > LATE_FROM_MINUTES);
    return late.length > 0 ? { step, carts: late.length, since: Math.min(...late), isNothingWritten } : null;
  };
  const hasBaked = carts.some(({ bakedAt }) => bakedAt !== null);
  const toMake = waiting.filter(({ cart, doughAt }) => cart.baking.restsInTheCold && doughAt === null);
  const doughs = overdue(
    "dough",
    toMake.map(({ plan }) => Math.max(NIGHT_OPENS_AT, inTheColdBy(plan))),
  );
  const unbaked = hasBaked
    ? null
    : overdue(
        "baked",
        waiting.map(({ cart }) => cart.outAt),
      );
  if (!unbaked) return doughs;
  return isNothingWritten && doughs ? { ...unbaked, since: doughs.since } : unbaked;
}

export function coolingCarts(
  carts: readonly CartOnTheFloor[],
  plant: Pick<Plant, "packingMinutes" | "coolingRacks">,
  now: number,
): Cooling | null {
  const cooling = carts.flatMap((entry) => {
    const { status, bakedAt, remainingUnits: units } = entry;
    const times = status.next === "packed" ? packingTimes(entry, plant) : null;
    return times && bakedAt !== null ? [{ units, packBy: times.packBy, minutes: Math.max(0, now - bakedAt) }] : [];
  });
  if (cooling.length === 0) return null;
  return {
    count: cooling.length,
    units: cooling.reduce((total, { units }) => total + units, 0),
    oldestMinutes: Math.max(...cooling.map(({ minutes }) => minutes)),
    isTooLong: cooling.some(({ packBy }) => now > packBy),
    freeRacks: Math.max(0, plant.coolingRacks - cooling.length),
  };
}

export function cartsToTakeOut(carts: readonly CartOnTheFloor[], now: number): number[] {
  const delay = carts.some(({ bakedAt }) => bakedAt !== null) ? minutesBehind(carts, now) : 0;
  return carts
    .filter((entry) => isInTheCold(entry) && now >= entry.cart.outOfTheColdAt + delay)
    .map(({ cart }) => cart.number);
}

export function minutesWithoutColdReading(
  carts: readonly CartOnTheFloor[],
  { productionDate, rooms }: Pick<NightFloor, "productionDate" | "rooms">,
  now: number,
): number | null {
  const inTheCold = carts.filter(isInTheCold).flatMap(({ doughAt }) => (doughAt === null ? [] : [doughAt]));
  if (inTheCold.length === 0) return null;
  const readings = rooms
    .filter(({ room }) => room === "cold-room")
    .map(({ at }) => minutesAfterMidnightOf(productionDate, new Date(at)));
  const minutes = now - Math.max(Math.min(...inTheCold), ...readings);
  return minutes >= COLD_ROOM_CHECK_MINUTES ? minutes : null;
}

function lateCart(carts: readonly CartOnTheFloor[], now: number): NightDelay["cart"] {
  const [next] = carts.filter(waitsForTheOven).toSorted((a, b) => a.cart.outAt - b.cart.outAt);
  if (!next) return null;
  const minutes = now - next.cart.outAt;
  return minutes > LATE_FROM_MINUTES ? { number: next.cart.number, minutes } : null;
}

function minutesBehind(carts: readonly CartOnTheFloor[], now: number): number {
  const lastBaked = carts.findLastIndex(({ bakedAt }) => bakedAt !== null);
  const following = carts.slice(lastBaked + 1).find(waitsForTheOven);
  return following ? Math.max(0, now - following.cart.outAt) : 0;
}

function expectedCarts(carts: readonly CartOnTheFloor[], now: number | null) {
  const delay = now === null ? 0 : minutesBehind(carts, now);
  return carts
    .filter(({ isLost, status }) => !isLost && status.next !== null)
    .map(({ cart, bakedAt }) => ({
      ...cart,
      outAt: bakedAt ?? Math.max(now ?? cart.outAt, cart.outAt + delay),
    }));
}
