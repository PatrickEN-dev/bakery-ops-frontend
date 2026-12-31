import { coveredDeliveries, type IsoDate } from "./calendar";
import type { Product } from "./catalog";
import { answeredSales, soldUnits, type ReportedDelivery } from "./history";
import { customersWithoutAnswer } from "./leftovers";
import { cartStatus, isLostWhole, type NightFloor, type Reading } from "./night-floor";
import type { ClosedRun } from "./night-path";
import { lotOf, ovenProgram, type Cart } from "./oven-program";
import type { Plant } from "./plant";
import { quantitiesBeyond, type ProductionRun, type ProductQuantity } from "./production-run";

export type PastNight = {
  run: ClosedRun;
  floor: NightFloor;
  plant: Plant;
  specialOrders: { id: string; customerName: string }[];
};

export type RackOfNight = {
  cart: Cart;
  lot: string;
  readings: Reading[];
  minutesLate: number | null;
  isLost: boolean;
};

export type ShortDelivery = { customerId: string; missing: ProductQuantity[] };

const MIDNIGHT_IN_THE_BAKERY = "T00:00:00-03:00";
const MILLISECONDS_PER_MINUTE = 60_000;
const TOLERANCE_MINUTES = 15;

export function momentOfNight(productionDate: IsoDate, minutes: number): string {
  return new Date(midnightOf(productionDate) + minutes * MILLISECONDS_PER_MINUTE).toISOString();
}

export function racksOfNight({ run, floor, plant }: PastNight, products: readonly Product[]): RackOfNight[] {
  const { productionDate } = run;
  return ovenProgram(run, products, plant).carts.map((cart) => {
    const record = floor.carts.find(({ cartNumber }) => cartNumber === cart.number);
    const { done } = cartStatus(record, cart.baking);
    const baked = done.find(({ step }) => step === "baked");
    return {
      cart,
      lot: lotOf(productionDate, cart.number),
      readings: done,
      minutesLate: baked ? Math.max(0, minutesOfNight(productionDate, baked.at) - cart.outAt) : null,
      isLost: isLostWhole(floor.losses, cart),
    };
  });
}

export function isLate({ minutesLate }: RackOfNight): boolean {
  return minutesLate !== null && minutesLate > TOLERANCE_MINUTES;
}

export function punctuality(racks: readonly RackOfNight[]): { written: number; onTime: number } {
  const written = racks.filter(({ minutesLate }) => minutesLate !== null);
  return { written: written.length, onTime: written.filter((rack) => !isLate(rack)).length };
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
  { productionDate }: Pick<ProductionRun, "productionDate">,
): { sold: ProductQuantity[]; withoutAnswer: number } {
  const deliveryDates = coveredDeliveries(productionDate);
  const delivered = history.filter(({ deliveryDate }) => deliveryDates.includes(deliveryDate));
  return {
    sold: answeredSales(delivered).map((record) => ({ productId: record.productId, units: soldUnits(record) })),
    withoutAnswer: customersWithoutAnswer(delivered).length,
  };
}

function minutesOfNight(productionDate: IsoDate, at: string): number {
  return Math.round((Date.parse(at) - midnightOf(productionDate)) / MILLISECONDS_PER_MINUTE);
}

function midnightOf(productionDate: IsoDate): number {
  return Date.parse(`${productionDate}${MIDNIGHT_IN_THE_BAKERY}`);
}
