import { addDays } from "@/domain/calendar";
import type { Product } from "@/domain/catalog";
import { cartSteps, type CartRecord, type CartStep, type NightFloor, type OvenStop } from "@/domain/night-floor";
import { inTheColdBy } from "@/domain/night-start";
import { ovenProgram, type Cart } from "@/domain/oven-program";
import { momentOfNight } from "@/domain/past-night";
import type { ProductionRun } from "@/domain/production-run";
import { emptyFloor } from "./floor";
import { PLANT } from "./plant-data";
import { pseudoRandomBetween } from "./pseudo-random";

const STOPS_AFTER_SHARE_OF_THE_RACKS = 0.55;
const RESERVE_MINUTES = 30;
const SHARE_OF_SLOW_RACKS = 0.07;
const SLOW_RACK_MINUTES = 20;
const USUAL_CELSIUS: Record<CartStep, readonly [minimum: number, maximum: number]> = {
  dough: [22, 24],
  baked: [96, 99],
  packed: [29, 34],
};
const SIGNATURES: NightFloor["signatures"] = [
  { step: "picking", by: "Dora" },
  { step: "production", by: "Nilo" },
  { step: "dispatch", by: "Dora" },
];
const DRIVERS: Record<string, string> = { "route-1": "Ivo", "route-2": "Cida", "route-3": "Ivo" };

export function fictionalFloor(
  run: Pick<ProductionRun, "productionDate" | "deliveryDates" | "orders">,
  products: readonly Product[],
  stop: Pick<OvenStop, "cause" | "minutes"> | null,
): NightFloor {
  const { productionDate } = run;
  const { carts } = ovenProgram(run, products, PLANT);
  const stoppedAt = carts[Math.floor(carts.length * STOPS_AFTER_SHARE_OF_THE_RACKS)]?.inAt ?? PLANT.ovenFrom;
  const minutes = stop?.minutes ?? 0;
  return {
    ...emptyFloor(productionDate),
    carts: carts.map((cart) => writtenRack(productionDate, cart, cart.outAt > stoppedAt ? minutes : 0)),
    stops: stop ? [{ id: "stop-1", startedAt: momentOfNight(productionDate, stoppedAt), ...stop }] : [],
    departures: run.deliveryDates.flatMap((deliveryDate, index) => {
      const dayBefore = addDays(deliveryDate, -1);
      const waited = index === 0 ? Math.max(0, minutes - RESERVE_MINUTES) : 0;
      return PLANT.routes.map(({ id: routeId, leavesAt }) => ({
        routeId,
        deliveryDate,
        driver: DRIVERS[routeId] ?? "",
        at: momentOfNight(dayBefore, leavesAt + wholeBetween(`leaves/${dayBefore}/${routeId}`, -6, 1) + waited),
      }));
    }),
    signatures: SIGNATURES,
  };
}

function writtenRack(productionDate: string, cart: Cart, delay: number): CartRecord {
  const key = `rack/${productionDate}/${cart.number}`;
  const isSlow = delay === 0 && pseudoRandomBetween(`${key}/slow`, 0, 1) < SHARE_OF_SLOW_RACKS;
  const bakedAt = cart.outAt + delay + wholeBetween(`${key}/baked`, -4, 8) + (isSlow ? SLOW_RACK_MINUTES : 0);
  const minutesOf: Record<CartStep, number> = {
    dough: inTheColdBy(cart, PLANT) - wholeBetween(`${key}/cold`, 5, 45),
    baked: bakedAt,
    packed: bakedAt + cart.baking.coolingMinutes + wholeBetween(`${key}/packed`, 2, 14),
  };
  return {
    cartNumber: cart.number,
    readings: cartSteps(cart.baking).map((step) => ({
      step,
      celsius: wholeBetween(`${key}/${step}/celsius`, ...USUAL_CELSIUS[step]),
      at: momentOfNight(productionDate, minutesOf[step]),
    })),
  };
}

function wholeBetween(key: string, minimum: number, maximum: number): number {
  return Math.round(pseudoRandomBetween(key, minimum, maximum));
}
