import type { IsoDate } from "./calendar";
import { usesIngredient, type Catalog } from "./catalog";
import { cartsOfLine, shipment } from "./delivery-note";
import { withoutLotWord } from "./lots";
import { lostUnitsOfCart, type BreadLoss, type NightFloor } from "./night-floor";
import { lotOf, ovenProgram, type Cart } from "./oven-program";
import type { PastNight } from "./past-night";
import type { Plant } from "./plant";
import {
  catalogOfNight,
  totalUnits,
  unitsOf,
  type CustomerQuantity,
  type ProductionRun,
  type ProductQuantity,
} from "./production-run";

export type NightOfLots = { run: ProductionRun; floor: Pick<NightFloor, "losses">; plant: Plant };

export type SearchedNight = NightOfLots & Pick<PastNight, "specialOrders">;

type Receiver = { customerId: string; units: number; isAtMost: boolean };

export type LotOfBread = { productId: string; receivers: Receiver[] };

type LotSpan = { first: string; last: string };

export type BreadMade = ProductQuantity & { lots: LotSpan[] };

export type LotSearch =
  | { kind: "found"; lot: string; productionDate: IsoDate; isDelivered: boolean; breads: LotOfBread[] }
  | { kind: "no-number"; night: LotSpan }
  | { kind: "unknown"; lot: string; night: LotSpan | null };

const LOT = /^(\d{4})(\d{1,3})?$/;
const DIGITS_OF_A_DAY = 4;

export function withTonight(pastNights: readonly PastNight[], tonight: SearchedNight): SearchedNight[] {
  return tonight.run.stage === "dispatched" ? [...pastNights] : [...pastNights, tonight];
}

export function findBreadLot<Night extends NightOfLots>(
  text: string,
  nights: readonly Night[],
  catalog: Pick<Catalog, "products" | "ingredients">,
): LotSearch | null {
  const typed = withoutLotWord(text);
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

export function breadMadeWith(
  ingredientId: string,
  night: NightOfLots,
  catalog: Pick<Catalog, "products" | "ingredients">,
): BreadMade[] {
  const { productionDate } = night.run;
  const { products } = catalogOfNight(night.run, catalog);
  const { carts } = ovenProgram(night.run, products, night.plant);
  return products
    .filter((product) => usesIngredient(product, ingredientId))
    .flatMap(({ id: productId }): BreadMade[] => {
      const own = carts.filter((cart) => cart.productId === productId);
      if (own.length > 0) {
        const left = own.map((cart) => ({ units: unitsLeftOn(cart, night.floor.losses) }));
        return [{ productId, units: totalUnits(left), lots: lotSpans(productionDate, own) }];
      }
      const units = unitsOf(shippedLines(night), productId);
      const lot = lotOf(productionDate);
      return units > 0 ? [{ productId, units, lots: [{ first: lot, last: lot }] }] : [];
    });
}

function lotSpans(productionDate: IsoDate, carts: readonly Cart[]): LotSpan[] {
  const numbers = carts.map(({ number }) => number);
  return numbers
    .filter((number) => !numbers.includes(number - 1))
    .map((first) => {
      const last = numbers.find((number) => number >= first && !numbers.includes(number + 1)) ?? first;
      return { first: lotOf(productionDate, first), last: lotOf(productionDate, last) };
    });
}

function unitsLeftOn({ number, units }: Cart, losses: readonly BreadLoss[]): number {
  return Math.max(0, units - lostUnitsOfCart(losses, number));
}

function lotsOfRack(night: NightOfLots, carts: readonly Cart[], cartNumber: number): LotOfBread[] {
  const cart = carts.find((one) => one.number === cartNumber);
  if (!cart) return [];
  const { losses } = night.floor;
  const baked = carts.filter(({ productId }) => productId === cart.productId);
  const receivers = shippedLines(night)
    .filter(({ productId }) => productId === cart.productId)
    .flatMap((line) => {
      const own = cartsOfLine(line, baked, losses);
      return own.includes(cart) ? [receiverFrom(cart, line, own, losses)] : [];
    });
  const unitsLeft = unitsLeftOn(cart, losses);
  const isMoreThanLeft = totalUnits(receivers.filter(({ isAtMost }) => !isAtMost)) > unitsLeft;
  return [
    {
      productId: cart.productId,
      receivers: receivers.map(({ customerId, units, isAtMost }) => ({
        customerId,
        units: Math.min(units, unitsLeft),
        isAtMost: isAtMost || isMoreThanLeft,
      })),
    },
  ];
}

function receiverFrom(
  cart: Cart,
  { customerId, units }: CustomerQuantity,
  own: readonly Cart[],
  losses: readonly BreadLoss[],
): Receiver {
  const plannedIn = ({ lines }: Cart) => totalUnits(lines.filter((line) => line.customerId === customerId));
  const lostOn = (carts: readonly Cart[]) =>
    carts.reduce((total, { number }) => total + lostUnitsOfCart(losses, number), 0);
  const planned = plannedIn(cart);
  if (planned === 0) return { customerId, units: Math.min(cart.units, units), isAtMost: true };
  const others = own.filter((one) => one !== cart);
  const missing = Math.max(0, totalUnits(own.map((one) => ({ units: plannedIn(one) }))) - units);
  const isMissingHere = others.length === 0 || (lostOn(others) === 0 && missing <= lostOn([cart]));
  const isMissingInOthers = lostOn([cart]) === 0 && missing <= lostOn(others);
  return {
    customerId,
    units: Math.min(isMissingHere ? planned - missing : planned, units),
    isAtMost: missing > 0 && !isMissingHere && !isMissingInOthers,
  };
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

export function shippedLines({ run }: NightOfLots): CustomerQuantity[] {
  return shipment(run, {}).filter(({ units }) => units > 0);
}
