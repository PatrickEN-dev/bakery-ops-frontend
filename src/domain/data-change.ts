import type { IsoDate } from "./calendar";
import type { Catalog } from "./catalog";
import { MAX_PRICE_CENTS } from "./costing";
import { saleOf, type ReportedDelivery } from "./history";
import { plannedKey, type PlanAdjustment } from "./planning";
import { MAX_UNITS, orderKey, type IngredientQuantity, type ProductionRun } from "./production-run";
import { MAX_STOCK_GRAMS, type StockLossReason } from "./stock";

export type DataTarget =
  | { kind: "orders"; customerId: string; productId: string }
  | { kind: "plan"; deliveryDate: IsoDate; productId: string }
  | { kind: "stock"; ingredientId: string }
  | { kind: "pack-prices"; ingredientId: string }
  | { kind: "sale-prices"; productId: string }
  | { kind: "sales"; deliveryDate: IsoDate; customerId: string; productId: string };

export type DataKind = DataTarget["kind"];

export const DATED_KINDS = ["orders", "plan", "stock"] as const;

export type DatedKind = (typeof DATED_KINDS)[number];

export type DataChange = {
  target: DataTarget;
  from: number | null;
  to: number | null;
  reason?: StockLossReason;
};

export type CurrentData = {
  run: ProductionRun;
  planAdjustments: readonly PlanAdjustment[];
  balances: readonly IngredientQuantity[];
  history: readonly ReportedDelivery[];
  catalog: Pick<Catalog, "products" | "ingredients">;
};

type UndoPlan = { changes: DataChange[]; keptCount: number; lockedCount: number };

export function itemKindOf(kind: DataKind): "product" | "ingredient" {
  return kind === "stock" || kind === "pack-prices" ? "ingredient" : "product";
}

export function isPriceKind(kind: DataKind): boolean {
  return kind === "pack-prices" || kind === "sale-prices";
}

export function isAcceptedValue(kind: DataKind, value: number): boolean {
  if (isPriceKind(kind)) return value > 0 && value <= MAX_PRICE_CENTS;
  return value >= 0 && value <= (kind === "stock" ? MAX_STOCK_GRAMS : MAX_UNITS);
}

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
    case "sales":
      return `sales/${target.deliveryDate}/${orderKey(target)}`;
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
    case "sales":
      return saleOf(data.history, target)?.soldUnits;
  }
}

export function isLocked({ kind }: DataTarget, { stage }: Pick<ProductionRun, "stage">): boolean {
  return kind === "orders" && stage !== "open";
}

export function undoOf(applied: readonly DataChange[], data: CurrentData): UndoPlan {
  const unchangedSince = applied.filter(({ target, to }) => currentValue(data, target) === to);
  const changes = unchangedSince.filter(({ target }) => !isLocked(target, data.run)).map(reversed);
  return {
    changes,
    keptCount: applied.length - unchangedSince.length,
    lockedCount: unchangedSince.length - changes.length,
  };
}

export function reversed({ target, from, to }: DataChange): DataChange {
  return { target, from: to, to: from };
}
