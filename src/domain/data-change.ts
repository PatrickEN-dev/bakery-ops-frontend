import type { IsoDate } from "./calendar";
import type { Catalog } from "./catalog";
import { plannedKey, type PlanAdjustment } from "./planning";
import { orderKey, type IngredientQuantity, type ProductionRun } from "./production-run";

export type DataTarget =
  | { kind: "orders"; customerId: string; productId: string }
  | { kind: "plan"; deliveryDate: IsoDate; productId: string }
  | { kind: "stock"; ingredientId: string }
  | { kind: "pack-prices"; ingredientId: string }
  | { kind: "sale-prices"; productId: string };

export type DataKind = DataTarget["kind"];

export type DataChange = { target: DataTarget; from: number | null; to: number | null };

export type CurrentData = {
  run: ProductionRun;
  planAdjustments: readonly PlanAdjustment[];
  balances: readonly IngredientQuantity[];
  catalog: Pick<Catalog, "products" | "ingredients">;
};

export type UndoPlan = { changes: DataChange[]; keptCount: number };

export function targetKey(target: DataTarget): string {
  switch (target.kind) {
    case "orders":
      return `orders/${orderKey(target)}`;
    case "plan":
      return `plan/${plannedKey(target)}`;
    case "stock":
    case "pack-prices":
      return `${target.kind}/${target.ingredientId}`;
    case "sale-prices":
      return `sale-prices/${target.productId}`;
  }
}

export function currentValue(data: CurrentData, target: DataTarget): number | null | undefined {
  switch (target.kind) {
    case "orders":
      return data.run.orders.find((order) => orderKey(order) === orderKey(target))?.units;
    case "plan":
      return data.planAdjustments.find((adjustment) => plannedKey(adjustment) === plannedKey(target))?.units ?? null;
    case "stock":
      return data.balances.find(({ ingredientId }) => ingredientId === target.ingredientId)?.grams;
    case "pack-prices":
      return data.catalog.ingredients.find(({ id }) => id === target.ingredientId)?.packPriceCents;
    case "sale-prices":
      return data.catalog.products.find(({ id }) => id === target.productId)?.salePriceCents;
  }
}

export function undoOf(applied: readonly DataChange[], data: CurrentData): UndoPlan {
  const changes = applied
    .filter(({ target, to }) => {
      const canChange = target.kind !== "orders" || data.run.stage === "open";
      return canChange && currentValue(data, target) === to;
    })
    .map(({ target, from, to }): DataChange => ({ target, from: to, to: from }));
  return { changes, keptCount: applied.length - changes.length };
}
