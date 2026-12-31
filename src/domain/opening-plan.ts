import { isBread, type Product } from "./catalog";
import type { OpeningPlan } from "./planning";
import { totalUnits, type ProductionRun, type ProductQuantity } from "./production-run";
import { trendBetween } from "./sales";
import { UNUSUAL_RATE } from "./usual-orders";

type PlanAgainstOrders = { plannedUnits: number; orderedUnits: number };

export function planAgainstOrders(
  { quantities, isByHand }: OpeningPlan,
  { orders }: Pick<ProductionRun, "orders">,
  products: readonly Product[],
): PlanAgainstOrders | null {
  const breadIds = new Set(products.filter(isBread).map(({ id }) => id));
  const breadsIn = (lines: readonly ProductQuantity[]) =>
    totalUnits(lines.filter(({ productId }) => breadIds.has(productId)));
  const plannedUnits = breadsIn(quantities);
  const orderedUnits = breadsIn(orders);
  const difference = trendBetween(plannedUnits, orderedUnits);
  if (difference === null) return null;
  const isFar = Math.abs(difference.rate) >= UNUSUAL_RATE;
  return isByHand || isFar ? { plannedUnits, orderedUnits } : null;
}
