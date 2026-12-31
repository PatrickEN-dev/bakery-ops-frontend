import { addDays, minutesAfterMidnightOf, type IsoDate } from "./calendar";
import { cartLeftBehind, cartsOnTheFloor, type CartOnTheFloor } from "./carts-on-the-floor";
import type { Product } from "./catalog";
import { answeredSales, soldUnits, type ReportedDelivery } from "./history";
import { customersWithoutAnswer } from "./leftovers";
import {
  USUAL_LEFT_OVER_DESTINATION,
  type BreadLoss,
  type Departure,
  type NightFloor,
  type PastLoss,
  type Reading,
} from "./night-floor";
import { LATE_FROM_MINUTES } from "./night-clock";
import type { ClosedRun } from "./night-path";
import { lotOf, ovenProgram, type Cart } from "./oven-program";
import type { Plant } from "./plant";
import {
  dispatchBalance,
  quantitiesBeyond,
  totalUnits,
  type ProductionRun,
  type ProductQuantity,
} from "./production-run";
import type { SpecialOrder } from "./special-order";

export type PastNight = {
  run: ClosedRun;
  floor: NightFloor;
  plant: Plant;
  specialOrders: SpecialOrder[];
};

export type RackOfNight = {
  cart: Cart;
  lot: string;
  units: number;
  readings: Reading[];
  minutesLate: number | null;
  restMinutes: number | null;
  leftBehind: number | null;
  isLost: boolean;
};

type RestSpread = { shortest: number; longest: number; deviation: number };

export type ShortDelivery = { customerId: string; missing: ProductQuantity[] };

type LossOfNight = Pick<BreadLoss, "destination" | "decision" | "units"> & Pick<PastLoss, "cause">;

type LossesOfBread = { productId: string; lossCents: number; losses: LossOfNight[] };

const MIDNIGHT_IN_THE_BAKERY = "T00:00:00-03:00";
const MILLISECONDS_PER_MINUTE = 60_000;

export function momentOfNight(productionDate: IsoDate, minutes: number): string {
  const midnight = Date.parse(`${productionDate}${MIDNIGHT_IN_THE_BAKERY}`);
  return new Date(midnight + minutes * MILLISECONDS_PER_MINUTE).toISOString();
}

export function racksOfNight({ run, floor, plant }: PastNight, products: readonly Product[]): RackOfNight[] {
  const { productionDate } = run;
  const carts = cartsOnTheFloor(ovenProgram(run, products, plant).carts, { ...floor, stops: [] }, plant);
  return carts.map((entry) => {
    const { cart, status, bakedAt, remainingUnits, isLost } = entry;
    return {
      cart,
      lot: lotOf(productionDate, cart.number),
      units: remainingUnits,
      readings: status.done,
      minutesLate: bakedAt === null ? null : Math.max(0, Math.round(bakedAt) - cart.outAt),
      restMinutes: restOf(entry),
      leftBehind: cartLeftBehind(entry, carts),
      isLost,
    };
  });
}

function restOf({ cart, doughAt, leftColdAt, bakedAt }: CartOnTheFloor): number | null {
  if (!cart.baking.restsInTheCold || doughAt === null) return null;
  const leftAt = leftColdAt ?? (bakedAt === null ? null : bakedAt - cart.baking.minutes - cart.baking.warmUpMinutes);
  return leftAt === null ? null : Math.max(0, Math.round(leftAt - doughAt));
}

export function restSpread(racks: readonly RackOfNight[]): RestSpread | null {
  const rests = racks.flatMap(({ restMinutes }) => (restMinutes === null ? [] : [restMinutes]));
  if (rests.length < 2) return null;
  const average = rests.reduce((total, rest) => total + rest, 0) / rests.length;
  const variance = rests.reduce((total, rest) => total + (rest - average) ** 2, 0) / rests.length;
  return {
    shortest: Math.min(...rests),
    longest: Math.max(...rests),
    deviation: Math.round(Math.sqrt(variance)),
  };
}

export function isLate({ minutesLate }: RackOfNight): boolean {
  return minutesLate !== null && minutesLate > LATE_FROM_MINUTES;
}

export function punctuality(racks: readonly RackOfNight[]): { total: number; written: number; onTime: number } {
  const baked = racks.filter(({ isLost }) => !isLost);
  const written = baked.filter(({ minutesLate }) => minutesLate !== null);
  return { total: baked.length, written: written.length, onTime: written.filter((rack) => !isLate(rack)).length };
}

export function minutesLateOnTheRoad(
  { routeId, deliveryDate, at }: Departure,
  { routes }: Pick<Plant, "routes">,
): number {
  const route = routes.find(({ id }) => id === routeId);
  if (!route) return 0;
  const minutes = minutesAfterMidnightOf(addDays(deliveryDate, -1), new Date(at)) - route.leavesAt;
  return minutes > LATE_FROM_MINUTES ? minutes : 0;
}

export function lateDepartures({ floor, plant }: Pick<PastNight, "floor" | "plant">): Departure[] {
  return floor.departures.filter((departure) => minutesLateOnTheRoad(departure, plant) > 0);
}

export function lossesByBread({ run, floor }: Pick<PastNight, "run" | "floor">): LossesOfBread[] {
  const { produced, dispatched, leftOverDestination = USUAL_LEFT_OVER_DESTINATION } = run;
  return produced
    .map(({ productId, unitCostCents }) => {
      const losses = addedUp([
        ...floor.losses.filter((loss) => loss.productId === productId),
        {
          cause: "left-over",
          destination: leftOverDestination,
          units: dispatchBalance(produced, dispatched, productId),
        },
      ]);
      return { productId, losses, lossCents: totalUnits(losses) * unitCostCents };
    })
    .filter(({ losses }) => losses.length > 0)
    .toSorted((a, b) => b.lossCents - a.lossCents);
}

function addedUp(losses: readonly LossOfNight[]): LossOfNight[] {
  const ofTheSameKind = Map.groupBy(losses, ({ cause, destination, decision }) =>
    [cause, destination, decision?.outcome].join("/"),
  );
  return [...ofTheSameKind.values()]
    .flatMap(([first, ...others]) => (first ? [{ ...first, units: totalUnits([first, ...others]) }] : []))
    .filter(({ units }) => units > 0)
    .toSorted((a, b) => b.units - a.units);
}

export function shortDeliveries({ orders, dispatched }: Pick<ClosedRun, "orders" | "dispatched">): ShortDelivery[] {
  return [...new Set(orders.map(({ customerId }) => customerId))].flatMap((customerId) => {
    const ofTheCustomer = (line: { customerId: string }) => line.customerId === customerId;
    const missing = quantitiesBeyond(orders.filter(ofTheCustomer), dispatched.filter(ofTheCustomer));
    return missing.length > 0 ? [{ customerId, missing }] : [];
  });
}

export function salesOfNight(
  history: readonly ReportedDelivery[],
  { deliveryDates }: Pick<ProductionRun, "deliveryDates">,
): { sold: ProductQuantity[]; withoutAnswer: number } {
  const delivered = history.filter(({ deliveryDate }) => deliveryDates.includes(deliveryDate));
  return {
    sold: answeredSales(delivered).map((record) => ({ productId: record.productId, units: soldUnits(record) })),
    withoutAnswer: customersWithoutAnswer(delivered).length,
  };
}
