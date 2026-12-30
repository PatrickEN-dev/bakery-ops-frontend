import type { Catalog } from "@/domain/catalog";
import { gramsOf, orderKey, pickingList, unitsOf, type ProductionRun } from "@/domain/production-run";

export type CountedNumbers = Record<"picked" | "produced" | "dispatched", Record<string, number>>;

type CountedRow = { key: string; counted: number; expected: number };

export function countedIn(
  run: ProductionRun,
  catalog: Pick<Catalog, "products" | "ingredients">,
): Partial<CountedNumbers> {
  if (run.stage === "open") return {};
  const expectedGrams = pickingList(run.orders, catalog);
  const picked = differencesIn(
    run.picked.map(({ ingredientId, grams }) => ({
      key: ingredientId,
      counted: grams,
      expected: gramsOf(expectedGrams, ingredientId),
    })),
  );
  if (run.stage === "picked") return { picked };
  const produced = differencesIn(
    run.produced.map(({ productId, units }) => ({
      key: productId,
      counted: units,
      expected: unitsOf(run.orders, productId),
    })),
  );
  if (run.stage === "produced") return { picked, produced };
  const orderedUnits = new Map(run.orders.map((order) => [orderKey(order), order.units]));
  const dispatched = differencesIn(
    run.dispatched.map((quantity) => {
      const key = orderKey(quantity);
      return { key, counted: quantity.units, expected: orderedUnits.get(key) ?? 0 };
    }),
  );
  return { picked, produced, dispatched };
}

function differencesIn(rows: CountedRow[]): Record<string, number> {
  return Object.fromEntries(
    rows.filter(({ counted, expected }) => counted !== expected).map(({ key, counted }) => [key, counted]),
  );
}
