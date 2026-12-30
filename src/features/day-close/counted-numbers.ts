import type { Catalog } from "@/domain/catalog";
import { gramsOf, orderKey, pickingList, unitsOf, type ProductionRun } from "@/domain/production-run";

export type CountedNumbers = Record<"picked" | "produced" | "dispatched", Record<string, number>>;

export type CountedRow = { key: string; counted: number; expected: number };

export function withCounts(numbers: Record<string, number>, rows: readonly CountedRow[]): Record<string, number> {
  const recounted = new Set(rows.map(({ key }) => key));
  return Object.fromEntries([
    ...Object.entries(numbers).filter(([key]) => !recounted.has(key)),
    ...rows.filter(({ counted, expected }) => counted !== expected).map(({ key, counted }) => [key, counted]),
  ]);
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
        expected: unitsOf(run.orders, productId),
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
