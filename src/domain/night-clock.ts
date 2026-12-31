import { waitsForTheOven, type CartOnTheFloor } from "./carts-on-the-floor";
import type { NightFloor } from "./night-floor";
import { lateRoutes } from "./oven-program";
import type { Plant, Route } from "./plant";
import type { ProductionRun } from "./production-run";

export const LATE_FROM_MINUTES = 10;

export type NightDelay = {
  cart: { number: number; minutes: number } | null;
  route: { route: Route; minutes: number } | null;
};
type Cooling = { count: number; oldestMinutes: number; isTooLong: boolean };

export function nightDelay(
  { stage, deliveryDates }: Pick<ProductionRun, "stage" | "deliveryDates">,
  carts: readonly CartOnTheFloor[],
  plant: Plant,
  floor: NightFloor,
  now: number,
): NightDelay {
  const clock = stage === "picked" && carts.some(({ bakedAt }) => bakedAt !== null) ? now : null;
  if (clock === null && carts.every(({ delayMinutes }) => delayMinutes === 0)) return { cart: null, route: null };
  const hasLeft = ({ id }: Route) =>
    floor.departures.some(({ routeId, deliveryDate }) => routeId === id && deliveryDate === deliveryDates[0]);
  const [latest] = lateRoutes(expectedCarts(carts, clock), plant)
    .filter(({ route }) => !hasLeft(route))
    .toSorted((a, b) => b.minutes - a.minutes);
  return { cart: clock === null ? null : lateCart(carts, clock), route: latest ?? null };
}

export function coolingCarts(
  carts: readonly CartOnTheFloor[],
  { packingMinutes }: Pick<Plant, "packingMinutes">,
  now: number,
): Cooling | null {
  const cooling = carts.flatMap(({ cart, status, bakedAt }) =>
    status.next === "packed" && bakedAt !== null ? [{ cart, minutes: Math.max(0, now - bakedAt) }] : [],
  );
  if (cooling.length === 0) return null;
  return {
    count: cooling.length,
    oldestMinutes: Math.max(...cooling.map(({ minutes }) => minutes)),
    isTooLong: cooling.some(({ cart, minutes }) => minutes > cart.baking.coolingMinutes + packingMinutes),
  };
}

function lateCart(carts: readonly CartOnTheFloor[], now: number): NightDelay["cart"] {
  const [next] = carts.filter(waitsForTheOven).toSorted((a, b) => a.cart.outAt - b.cart.outAt);
  if (!next) return null;
  const minutes = now - next.cart.outAt;
  return minutes >= LATE_FROM_MINUTES ? { number: next.cart.number, minutes } : null;
}

function expectedCarts(carts: readonly CartOnTheFloor[], now: number | null) {
  const lastBaked = carts.findLastIndex(({ bakedAt }) => bakedAt !== null);
  const following = carts.slice(lastBaked + 1).find(waitsForTheOven);
  const delay = now === null || !following ? 0 : Math.max(0, now - following.cart.outAt);
  return carts
    .filter(({ isLost, status }) => !isLost && status.next !== null)
    .map(({ cart, bakedAt }) => ({
      ...cart,
      outAt: bakedAt ?? Math.max(now ?? cart.outAt, cart.outAt + delay),
    }));
}
