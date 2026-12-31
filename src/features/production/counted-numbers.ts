import type { Catalog } from "@/domain/catalog";
import {
  gramsOf,
  orderKey,
  pickingList,
  unitsOf,
  type ProductionRun,
  type ProductQuantity,
} from "@/domain/production-run";

const COUNTED_STAGES = ["picked", "produced", "dispatched"] as const;

export type CountedNumbers = Record<(typeof COUNTED_STAGES)[number], Record<string, number>>;

export type CountedRow = { key: string; counted: number; expected: number };

export function unitsToCount(
  orders: readonly ProductQuantity[],
  losses: readonly ProductQuantity[],
  productId: string,
): number {
  return unitsOf(orders, productId) - unitsOf(losses, productId);
}

export function withCounts(numbers: Record<string, number>, rows: readonly CountedRow[]): Record<string, number> {
  const recounted = new Set(rows.map(({ key }) => key));
  return Object.fromEntries([
    ...Object.entries(numbers).filter(([key]) => !recounted.has(key)),
    ...rows.filter(({ counted, expected }) => counted !== expected).map(({ key, counted }) => [key, counted]),
  ]);
}

export function hasCountsToConfirm(counted: CountedNumbers, stage: ProductionRun["stage"]): boolean {
  const confirmedStages = COUNTED_STAGES.findIndex((counting) => counting === stage) + 1;
  return COUNTED_STAGES.slice(confirmedStages).some((counting) => Object.keys(counted[counting]).length > 0);
}

export function countedInLastStep(
  run: ProductionRun,
  catalog: Pick<Catalog, "products" | "ingredients">,
): Partial<CountedNumbers> {
  switch (run.stage) {
    case "open":
      return {};
    case "picked": {
      const expectedGrams = pickingList(run.orders, catalog);
      const rows = run.picked.map(({ ingredientId, grams }) => ({
        key: ingredientId,
        counted: grams,
        expected: gramsOf(expectedGrams, ingredientId),
      }));
      return { picked: withCounts({}, rows) };
    }
    case "produced": {
      const rows = run.produced.map(({ productId, units }) => ({
        key: productId,
        counted: units,
        expected: unitsToCount(run.orders, run.losses ?? [], productId),
      }));
      return { produced: withCounts({}, rows) };
    }
    case "dispatched": {
      const orderedUnits = new Map(run.orders.map((order) => [orderKey(order), order.units]));
      const rows = run.dispatched.map((quantity) => {
        const key = orderKey(quantity);
        return { key, counted: quantity.units, expected: orderedUnits.get(key) ?? 0 };
      });
      return { dispatched: withCounts({}, rows) };
    }
  }
}
