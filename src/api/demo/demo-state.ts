import { ApiError } from "@/api/api-error";
import type { IsoDate } from "@/domain/calendar";
import type { PlanAdjustment } from "@/domain/planning";
import type { Catalog } from "@/domain/catalog";
import type { IngredientQuantity, Order, ProductionRun } from "@/domain/production-run";
import type { IngredientMovement, OpenPurchase, ProductMovement, StockMovement } from "@/domain/stock";
import { buildCatalog, type CatalogItems } from "./catalog-data";

export type DemoState = {
  run: ProductionRun;
  planAdjustments: PlanAdjustment[];
  catalogItems: CatalogItems;
  openingBalances: IngredientQuantity[];
  openPurchases: OpenPurchase[];
  cancelledPurchases: OpenPurchase[];
  nextPurchaseNumber: number;
  movements: StockMovement[];
  stepMovementIds: Partial<Record<ConfirmedStage, string[]>>;
};

export type ConfirmedStage = Exclude<ProductionRun["stage"], "open">;

export type NewMovement = Omit<IngredientMovement, "id" | "occurredAt"> | Omit<ProductMovement, "id" | "occurredAt">;

export function balancesOf({ openingBalances, movements }: DemoState): IngredientQuantity[] {
  return openingBalances.map(({ ingredientId, grams }) => ({
    ingredientId,
    grams: movements.reduce(
      (balance, movement) =>
        "ingredientId" in movement && movement.ingredientId === ingredientId ? balance + movement.grams : balance,
      grams,
    ),
  }));
}

export function currentCatalog({ catalogItems }: DemoState): Catalog {
  return buildCatalog("en", catalogItems);
}

export function withEveryOrder(run: ProductionRun, { products, customers }: Catalog): ProductionRun {
  if (run.stage !== "open") return run;
  const orders = products.flatMap(({ id: productId }) =>
    customers.map(
      ({ id: customerId }): Order =>
        run.orders.find((order) => order.productId === productId && order.customerId === customerId) ?? {
          customerId,
          productId,
          units: 0,
          originalUnits: 0,
        },
    ),
  );
  return { ...run, orders };
}

export function idsOf(items: { id: string }[]): string[] {
  return items.map(({ id }) => id);
}

export function appendMovements(
  { movements }: DemoState,
  newMovements: NewMovement[],
  occurredAt: string,
): StockMovement[] {
  const recorded = newMovements
    .filter((movement) => ("grams" in movement ? movement.grams : movement.units) !== 0)
    .map((movement, index) => ({
      ...movement,
      valueCents: Math.round(movement.valueCents),
      id: `movement-${movements.length + index + 1}`,
      occurredAt,
    }));
  return [...movements, ...recorded];
}

export function requireCurrentRun({ run }: DemoState, productionDate: IsoDate): void {
  if (run.productionDate !== productionDate) throw new ApiError("stale-run");
}

export function requireKnown(ids: string[], knownIds: string[]): void {
  const isRepeated = new Set(ids).size < ids.length;
  if (isRepeated || !ids.every((id) => knownIds.includes(id))) throw new ApiError("unknown-item");
}

export function requireEachOnce(ids: string[], expectedIds: string[]): void {
  requireKnown(ids, expectedIds);
  if (ids.length < expectedIds.length) throw new ApiError("unknown-item");
}

export function requireWholeNumber(value: number, maximum: number): void {
  if (!Number.isInteger(value) || value < 0 || value > maximum) throw new ApiError("invalid-number");
}
