import { ApiError } from "@/api/api-error";
import type { IsoDate, WorkDays } from "@/domain/calendar";
import type { Catalog, Ingredient } from "@/domain/catalog";
import type { ReportedDelivery } from "@/domain/history";
import type { Leftovers } from "@/domain/leftovers";
import { MAX_CELSIUS, MAX_PERSON_NAME_LENGTH, type NightFloor, type PastLoss } from "@/domain/night-floor";
import type { PastNight } from "@/domain/past-night";
import type { OrderDeadline } from "@/domain/order-deadline";
import type { OpeningPlan, PlanAdjustment, PlanNote } from "@/domain/planning";
import type { Plant } from "@/domain/plant";
import type { Upkeep } from "@/domain/upkeep";
import { replayLots } from "@/domain/lots";
import {
  catalogOfNight,
  totalGrams,
  type IngredientQuantity,
  type Order,
  type ProductionRun,
} from "@/domain/production-run";
import { withSpecialOrders, type SpecialOrder } from "@/domain/special-order";
import type { IngredientMovement, Lot, OpenPurchase, ProductMovement, Receipt, StockMovement } from "@/domain/stock";
import { buildCatalog, type CatalogItems } from "./catalog-data";

export type DemoState = {
  startedOn: IsoDate;
  run: ProductionRun;
  closedDeliveries: ReportedDelivery[];
  closedLosses: PastLoss[];
  pastNights: PastNight[];
  planAdjustments: PlanAdjustment[];
  specialOrders: SpecialOrder[];
  leftovers: Leftovers[];
  plant: Plant;
  floor: NightFloor;
  catalogItems: CatalogItems;
  openingLots: Lot[];
  openPurchases: OpenPurchase[];
  cancelledPurchases: OpenPurchase[];
  receipts: Receipt[];
  nextPurchaseNumber: number;
  nextItemNumber: number;
  earlierPrices: ({ ingredientId: string } & Pick<Ingredient, "packPriceCents" | "pricedOn">)[];
  movements: StockMovement[];
  stepMovementIds: Partial<Record<ConfirmedStage, string[]>>;
  orderDeadline: OrderDeadline;
  openingPlan: OpeningPlan;
  planNotes: PlanNote[];
  workDays: WorkDays;
  upkeep: Upkeep[];
};

export type ConfirmedStage = Exclude<ProductionRun["stage"], "open">;

export type NewMovement = Omit<IngredientMovement, "id" | "occurredAt"> | Omit<ProductMovement, "id" | "occurredAt">;

export function balancesOf({ catalogItems, openingLots, movements }: DemoState): IngredientQuantity[] {
  return idsOf(catalogItems.ingredients).map((ingredientId) => ({
    ingredientId,
    grams: movements.reduce(
      (balance, movement) =>
        "ingredientId" in movement && movement.ingredientId === ingredientId ? balance + movement.grams : balance,
      totalGrams(openingLots.filter((lot) => lot.ingredientId === ingredientId)),
    ),
  }));
}

export function lotsOf({ openingLots, movements }: DemoState): Lot[] {
  return replayLots(openingLots, movements);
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

export function currentRun(state: DemoState): ProductionRun {
  const { run, specialOrders } = state;
  return withSpecialOrders(run, specialOrders, catalogOfNight(run, currentCatalog(state)).products);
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

export function correctionsOf({ movements }: DemoState, movementIds: readonly string[]): NewMovement[] {
  return movements.filter(({ id }) => movementIds.includes(id)).map(reversed);
}

function reversed(movement: StockMovement): NewMovement {
  const valueCents = -movement.valueCents;
  return "ingredientId" in movement
    ? {
        kind: "correction",
        ingredientId: movement.ingredientId,
        grams: -movement.grams,
        valueCents,
        undoes: movement.id,
      }
    : { kind: "correction", productId: movement.productId, units: -movement.units, valueCents };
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

export function requireCelsius(value: number): void {
  if (!(value >= 0 && value <= MAX_CELSIUS) || Math.round(value * 10) / 10 !== value) {
    throw new ApiError("invalid-number");
  }
}

export function requirePersonName(name: string): void {
  if (name.trim().length > MAX_PERSON_NAME_LENGTH) throw new ApiError("name-too-long");
}
