import type { Product } from "./catalog";
import { doughPlan } from "./dough-plan";
import type { OvenProgram } from "./oven-program";
import type { Plant } from "./plant";

type NightStart = { firstDoughAt: number; ovenOnAt: number };

export function nightStart(
  { carts, startsAt }: Pick<OvenProgram, "carts" | "startsAt">,
  products: readonly Product[],
  plant: Plant,
): NightStart | null {
  const [first] = doughPlan(carts, products, plant);
  return first ? { firstDoughAt: first.startsAt, ovenOnAt: startsAt - plant.heatingMinutes } : null;
}
