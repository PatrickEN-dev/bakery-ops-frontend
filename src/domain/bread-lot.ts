import type { IsoDate } from "./calendar";
import type { Catalog } from "./catalog";
import { cartsOfLine, shipment } from "./delivery-note";
import type { NightFloor } from "./night-floor";
import { lotOf, ovenProgram, type Cart } from "./oven-program";
import type { Plant } from "./plant";
import { catalogOfNight, totalUnits, type CustomerQuantity, type ProductionRun } from "./production-run";

export type NightOfLots = { run: ProductionRun; floor: Pick<NightFloor, "losses">; plant: Plant };

type Receiver = { customerId: string; units: number; isAtMost: boolean };

export type LotOfBread = { productId: string; receivers: Receiver[] };

type LotsOfNight = { first: string; last: string };

export type LotSearch =
  | { kind: "found"; lot: string; productionDate: IsoDate; isDelivered: boolean; breads: LotOfBread[] }
  | { kind: "no-number"; night: LotsOfNight }
  | { kind: "unknown"; lot: string; night: LotsOfNight | null };

const LOT = /^(\d{4})(\d{1,3})?$/;
const LOT_WORD = /^\s*lote?\b/i;
const DIGITS_OF_A_DAY = 4;

export function findBreadLot<Night extends NightOfLots>(
  text: string,
  nights: readonly Night[],
  catalog: Pick<Catalog, "products" | "ingredients">,
): LotSearch | null {
  const typed = text.replace(LOT_WORD, "").trim();
  const digits = typed.replace(/\D/g, "");
  if (digits.length < DIGITS_OF_A_DAY && typed.length <= DIGITS_OF_A_DAY) return null;
  const [, day, number = "0"] = LOT.exec(digits) ?? [];
  const night = nights.findLast(({ run }) => lotOf(run.productionDate) === day);
  if (!day || !night) return { kind: "unknown", lot: typed, night: null };
  const { productionDate } = night.run;
  const { products } = catalogOfNight(night.run, catalog);
  const { carts } = ovenProgram(night.run, products, night.plant);
  const cartNumber = Number(number);
  const breads = cartNumber === 0 ? lotsWithoutRack(night, carts) : lotsOfRack(night, carts, cartNumber);
  if (breads.length > 0) {
    const lot = cartNumber === 0 ? day : lotOf(productionDate, cartNumber);
    return { kind: "found", lot, productionDate, isDelivered: night.run.stage === "dispatched", breads };
  }
  const ofTheNight = { first: lotOf(productionDate, 1), last: lotOf(productionDate, carts.length) };
  if (cartNumber === 0) return { kind: "no-number", night: ofTheNight };
  return { kind: "unknown", lot: lotOf(productionDate, cartNumber), night: ofTheNight };
}

function lotsOfRack(night: NightOfLots, carts: readonly Cart[], cartNumber: number): LotOfBread[] {
  const cart = carts.find((one) => one.number === cartNumber);
  if (!cart) return [];
  const baked = carts.filter(({ productId }) => productId === cart.productId);
  const receivers = shippedLines(night)
    .filter(({ productId }) => productId === cart.productId)
    .flatMap((line) => {
      const own = cartsOfLine(line, baked, night.floor.losses);
      return own.includes(cart) ? [receiverFrom(cart, line, own)] : [];
    });
  return [{ productId: cart.productId, receivers }];
}

function receiverFrom(cart: Cart, { customerId, units }: CustomerQuantity, own: readonly Cart[]): Receiver {
  const plannedIn = ({ lines }: Cart) => totalUnits(lines.filter((line) => line.customerId === customerId));
  const planned = plannedIn(cart);
  const isAtMost = planned === 0 || units < totalUnits(own.map((one) => ({ units: plannedIn(one) })));
  return { customerId, units: Math.min(planned || cart.units, units), isAtMost };
}

function lotsWithoutRack(night: NightOfLots, carts: readonly Cart[]): LotOfBread[] {
  const lines = shippedLines(night).filter(({ productId }) => !carts.some((cart) => cart.productId === productId));
  return [...new Set(lines.map(({ productId }) => productId))].map((productId) => ({
    productId,
    receivers: lines
      .filter((line) => line.productId === productId)
      .map(({ customerId, units }) => ({ customerId, units, isAtMost: false })),
  }));
}

function shippedLines({ run }: NightOfLots): CustomerQuantity[] {
  return shipment(run, {}).filter(({ units }) => units > 0);
}
