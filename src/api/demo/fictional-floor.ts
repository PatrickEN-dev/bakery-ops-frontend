import { addDays } from "@/domain/calendar";
import type { Product } from "@/domain/catalog";
import { MINUTES_PER_HOUR } from "@/domain/plant";
import {
  CLEANING_AREAS,
  cartSteps,
  type CartRecord,
  type CartStep,
  type NightFloor,
  type NightStop,
} from "@/domain/night-floor";
import { doughPlan, inTheColdBy } from "@/domain/dough-plan";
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
const MIXER = "Nilo";
const COLD_ROOM_HOURS = [14, 16, 18, 20, 22, 24, 26];
const WARM_AT_HOUR = 20;
const WARM_CELSIUS = 7.5;
const SLOW_TO_COOL = "white-loaf";
const CLEANED_AT = 30 * MINUTES_PER_HOUR;
const DRIVERS: Record<string, string> = { "route-1": "Ivo", "route-2": "Cida", "route-3": "Ivo" };

export function fictionalFloor(
  run: Pick<ProductionRun, "productionDate" | "deliveryDates" | "orders">,
  products: readonly Product[],
  stop: Pick<NightStop, "cause" | "minutes"> | null,
): NightFloor {
  const { productionDate } = run;
  const { carts } = ovenProgram(run, products, PLANT);
  const stoppedAt = carts[Math.floor(carts.length * STOPS_AFTER_SHARE_OF_THE_RACKS)]?.inAt ?? PLANT.ovenFrom;
  const minutes = stop?.minutes ?? 0;
  return {
    ...emptyFloor(productionDate),
    carts: carts.map((cart) => writtenRack(productionDate, cart, cart.outAt > stoppedAt ? minutes : 0)),
    doughs: doughPlan(carts, products, PLANT).map(({ productId, number, startsAt, minutes: mixing }) => {
      const key = `dough/${productionDate}/${productId}/${number}`;
      return {
        productId,
        number,
        celsius: wholeBetween(key, ...USUAL_CELSIUS.dough),
        pieceGrams: null,
        by: MIXER,
        at: momentOfNight(productionDate, startsAt + mixing - wholeBetween(`${key}/early`, 45, 60)),
      };
    }),
    stops: stop
      ? [{ id: "stop-1", area: "oven", oven: null, startedAt: momentOfNight(productionDate, stoppedAt), ...stop }]
      : [],
    rooms: COLD_ROOM_HOURS.map((hour) => ({
      room: "cold-room" as const,
      celsius:
        stop?.cause === "no-rack" && hour === WARM_AT_HOUR
          ? WARM_CELSIUS
          : wholeBetween(`cold/${productionDate}/${hour}`, 6, 10) / 2,
      at: momentOfNight(
        productionDate,
        hour * MINUTES_PER_HOUR + wholeBetween(`cold/${productionDate}/${hour}/at`, 0, 20),
      ),
    })),
    cleaning: CLEANING_AREAS.map((area, index) => ({
      area,
      at: momentOfNight(productionDate, CLEANED_AT + index * MINUTES_PER_HOUR),
    })),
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
    dough: inTheColdBy(cart) - wholeBetween(`${key}/cold`, 5, 45),
    baked: bakedAt,
    packed: bakedAt + coolingOf(cart) + wholeBetween(`${key}/packed`, 0, 6),
  };
  const leftColdAt = bakedAt - cart.baking.minutes - cart.baking.warmUpMinutes;
  return {
    cartNumber: cart.number,
    leftColdAt: cart.baking.restsInTheCold ? momentOfNight(productionDate, leftColdAt) : undefined,
    readings: cartSteps(cart.baking).map((step) => ({
      step,
      celsius: wholeBetween(`${key}/${step}/celsius`, ...USUAL_CELSIUS[step]),
      at: momentOfNight(productionDate, minutesOf[step]),
    })),
  };
}

function coolingOf({ productId, baking: { coolingMinutes } }: Cart): number {
  return productId === SLOW_TO_COOL ? coolingMinutes + 12 : coolingMinutes;
}

function wholeBetween(key: string, minimum: number, maximum: number): number {
  return Math.round(pseudoRandomBetween(key, minimum, maximum));
}
