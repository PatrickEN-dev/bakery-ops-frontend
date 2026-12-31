import type { Product } from "./catalog";
import { doughSheet } from "./dough";
import type { Cart } from "./oven-program";
import { MINUTES_PER_HOUR, type Plant } from "./plant";
import { totalUnits } from "./production-run";

export type PlannedDough = {
  productId: string;
  number: number;
  count: number;
  units: number;
  minutes: number;
  startsAt: number;
  readyBy: number;
  cartNumbers: number[];
};

export function inTheColdBy({ outOfTheColdAt, baking }: Pick<Cart, "outOfTheColdAt" | "baking">): number {
  return outOfTheColdAt - baking.coldRestHours * MINUTES_PER_HOUR;
}

export function doughPlan(carts: readonly Cart[], products: readonly Product[], plant: Plant): PlannedDough[] {
  const doughs = products
    .flatMap((product) => doughsOf(product, carts, plant))
    .toSorted((a, b) => a.readyBy - b.readyBy);
  let mixerFreeUntil = Infinity;
  return doughs
    .toReversed()
    .map((dough) => {
      const startsAt = Math.min(dough.readyBy, mixerFreeUntil) - dough.minutes;
      mixerFreeUntil = startsAt;
      return { ...dough, startsAt };
    })
    .toReversed();
}

export function doughOfCart(doughs: readonly PlannedDough[], cartNumber: number): PlannedDough | undefined {
  return doughs.find(({ cartNumbers }) => cartNumbers.includes(cartNumber));
}

function doughsOf(product: Product, carts: readonly Cart[], plant: Plant): Omit<PlannedDough, "startsAt">[] {
  const own = carts.filter(({ productId }) => productId === product.id);
  const units = totalUnits(own);
  if (units === 0) return [];
  const { doughs: count, unitsPerDough } = doughSheet(product, units, plant);
  const placed = own.map((cart, index) => {
    const from = totalUnits(own.slice(0, index));
    return { cart, from, to: from + cart.units };
  });
  return Array.from({ length: count }, (_, index) => {
    const from = (index * units) / count;
    const to = ((index + 1) * units) / count;
    const filled = placed.filter((one) => one.from < to && one.to > from).map(({ cart }) => cart);
    return {
      productId: product.id,
      number: index + 1,
      count,
      units: unitsPerDough,
      minutes: Math.max(plant.mixingMinutes, product.recipe.mixingMinutes ?? 0),
      readyBy: Math.min(...filled.map((cart) => (cart.baking.restsInTheCold ? inTheColdBy(cart) : cart.inAt))),
      cartNumbers: filled.map(({ number }) => number),
    };
  });
}
