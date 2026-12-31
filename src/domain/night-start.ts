import type { Product } from "./catalog";
import { doughSheet } from "./dough";
import type { Cart, OvenProgram } from "./oven-program";
import { MINUTES_PER_HOUR, type Plant } from "./plant";
import { totalUnits } from "./production-run";

type NightStart = { firstDoughAt: number; ovenOnAt: number };

export function nightStart(
  { carts, startsAt }: Pick<OvenProgram, "carts" | "startsAt">,
  products: readonly Product[],
  plant: Plant,
): NightStart | null {
  if (carts.length === 0) return null;
  const doughs = products
    .flatMap((product) => {
      const minutes = Math.max(plant.mixingMinutes, product.recipe.mixingMinutes ?? 0);
      return doughsReadyBy(product, carts, plant).map((readyBy) => ({ readyBy, minutes }));
    })
    .toSorted((a, b) => a.readyBy - b.readyBy);
  const latestStarts = doughs.map(
    ({ readyBy }, index) => readyBy - doughs.slice(0, index + 1).reduce((sum, { minutes }) => sum + minutes, 0),
  );
  return { firstDoughAt: Math.min(...latestStarts), ovenOnAt: startsAt - plant.heatingMinutes };
}

export function inTheColdBy(
  { outOfTheColdAt }: Pick<Cart, "outOfTheColdAt">,
  { coldRestHours }: Pick<Plant, "coldRestHours">,
): number {
  return outOfTheColdAt - coldRestHours * MINUTES_PER_HOUR;
}

function doughsReadyBy(product: Product, carts: readonly Cart[], plant: Plant): number[] {
  const own = carts.filter(({ productId }) => productId === product.id);
  const units = totalUnits(own);
  if (units === 0) return [];
  const { doughs } = doughSheet(product, units, plant);
  const firstCarts = Array.from({ length: doughs }, (_, index) => cartOfUnit(own, (index * units) / doughs));
  return firstCarts.flatMap((cart) => {
    if (!cart) return [];
    return cart.baking.restsInTheCold ? inTheColdBy(cart, plant) : cart.inAt;
  });
}

function cartOfUnit(carts: readonly Cart[], unit: number): Cart | undefined {
  return carts.find((_, index) => totalUnits(carts.slice(0, index + 1)) > unit);
}
