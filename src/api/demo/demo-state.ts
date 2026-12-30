import type {
  ConfirmDispatch,
  ConfirmPicking,
  ConfirmProduction,
  PlacePurchase,
  SetOrderQuantity,
  SetPackPrice,
  SetPlannedQuantity,
  SetSalePrice,
} from "@/api/bakery-api";
import { ApiError } from "@/api/api-error";
import type { IsoDate } from "@/domain/calendar";
import { findById } from "@/domain/catalog";
import { ingredientCostCents, MAX_PRICE_CENTS, recipeCost } from "@/domain/costing";
import { plannedDeliveryDates, type PlanAdjustment } from "@/domain/planning";
import {
  dispatchBalance,
  gramsOf,
  MAX_PRODUCED_UNITS,
  MAX_UNITS,
  orderKey,
  runLosses,
  unitsOf,
  type IngredientQuantity,
  type ProductionRun,
} from "@/domain/production-run";
import type { IngredientMovement, OpenPurchase, ProductMovement, StockMovement } from "@/domain/stock";
import { buildCatalog, type PriceChanges } from "./catalog-data";

export type DemoState = {
  run: ProductionRun;
  planAdjustments: PlanAdjustment[];
  priceChanges: PriceChanges;
  openingBalances: IngredientQuantity[];
  openPurchases: OpenPurchase[];
  nextPurchaseNumber: number;
  movements: StockMovement[];
};

type NewMovement =
  | Omit<IngredientMovement, "id" | "occurredAt">
  | Omit<ProductMovement, "id" | "occurredAt">;

export function balancesOf({ openingBalances, movements }: DemoState): IngredientQuantity[] {
  return openingBalances.map(({ ingredientId, grams }) => ({
    ingredientId,
    grams: movements.reduce(
      (balance, movement) =>
        "ingredientId" in movement && movement.ingredientId === ingredientId
          ? balance + movement.grams
          : balance,
      grams,
    ),
  }));
}

export function setOrderQuantity(state: DemoState, command: SetOrderQuantity): DemoState {
  const { units } = command;
  requireCurrentRun(state, command.productionDate);
  if (state.run.stage !== "open") throw new ApiError("run-locked");
  requireKnown([orderKey(command)], state.run.orders.map(orderKey));
  requireUnits(units);
  const orders = state.run.orders.map((order) =>
    orderKey(order) === orderKey(command) ? { ...order, units } : order,
  );
  return { ...state, run: { ...state.run, orders } };
}

export function setPlannedQuantity(state: DemoState, command: SetPlannedQuantity): DemoState {
  const { deliveryDate, productId, units } = command;
  requireCurrentRun(state, command.productionDate);
  requireKnown([deliveryDate], plannedDeliveryDates(command.productionDate));
  requireKnown([productId], idsOf(currentCatalog(state).products));
  const otherAdjustments = state.planAdjustments.filter(
    (adjustment) => adjustment.deliveryDate !== deliveryDate || adjustment.productId !== productId,
  );
  if (units === null) return { ...state, planAdjustments: otherAdjustments };
  requireUnits(units);
  return { ...state, planAdjustments: [...otherAdjustments, { deliveryDate, productId, units }] };
}

export function setPackPrice(state: DemoState, { ingredientId, packPriceCents }: SetPackPrice): DemoState {
  requireKnown([ingredientId], idsOf(currentCatalog(state).ingredients));
  requirePrice(packPriceCents);
  const packPricesCents = { ...state.priceChanges.packPricesCents, [ingredientId]: packPriceCents };
  return { ...state, priceChanges: { ...state.priceChanges, packPricesCents } };
}

export function setSalePrice(state: DemoState, { productId, salePriceCents }: SetSalePrice): DemoState {
  requireKnown([productId], idsOf(currentCatalog(state).products));
  requirePrice(salePriceCents);
  const salePricesCents = { ...state.priceChanges.salePricesCents, [productId]: salePriceCents };
  return { ...state, priceChanges: { ...state.priceChanges, salePricesCents } };
}

export function placePurchase(
  state: DemoState,
  { supplierId, items }: PlacePurchase,
  placedAt: string,
): DemoState {
  if (items.length === 0) throw new ApiError("invalid-number");
  const { ingredients } = currentCatalog(state);
  const soldBySupplier = ingredients.filter((ingredient) => ingredient.supplierId === supplierId);
  requireKnown(items.map(({ ingredientId }) => ingredientId), idsOf(soldBySupplier));
  for (const { packs } of items) {
    if (packs === 0) throw new ApiError("invalid-number");
    requireUnits(packs);
  }
  const purchase: OpenPurchase = {
    id: `purchase-${state.nextPurchaseNumber}`,
    supplierId,
    placedAt,
    items: items.map((item) => ({
      ...item,
      packPriceCents: findById(ingredients, item.ingredientId).packPriceCents,
    })),
  };
  return {
    ...state,
    openPurchases: [...state.openPurchases, purchase],
    nextPurchaseNumber: state.nextPurchaseNumber + 1,
  };
}

export function receivePurchase(state: DemoState, purchaseId: string, occurredAt: string): DemoState {
  const purchase = state.openPurchases.find(({ id }) => id === purchaseId);
  if (!purchase) throw new ApiError("purchase-not-found");
  const { ingredients } = currentCatalog(state);
  const movements = purchase.items.map(({ ingredientId, packs, packPriceCents }): NewMovement => ({
    kind: "purchase",
    ingredientId,
    grams: packs * findById(ingredients, ingredientId).packGrams,
    valueCents: packs * packPriceCents,
  }));
  return {
    ...state,
    openPurchases: state.openPurchases.filter(({ id }) => id !== purchaseId),
    movements: appendMovements(state, movements, occurredAt),
  };
}

export function confirmPicking(state: DemoState, command: ConfirmPicking, occurredAt: string): DemoState {
  requireCurrentRun(state, command.productionDate);
  if (state.run.stage !== "open") throw new ApiError("stage-out-of-order");
  const { ingredients } = currentCatalog(state);
  requireEachOnce(command.picked.map(({ ingredientId }) => ingredientId), idsOf(ingredients));
  const picked = balancesOf(state).map(({ ingredientId, grams: balanceGrams }) => {
    const grams = gramsOf(command.picked, ingredientId);
    if (!isWholeNumber(grams)) throw new ApiError("invalid-number");
    if (grams > balanceGrams) throw new ApiError("insufficient-stock");
    return { ingredientId, grams };
  });
  const movements = picked.map(({ ingredientId, grams }): NewMovement => ({
    kind: "picking",
    ingredientId,
    grams: -grams,
    valueCents: -ingredientCostCents(findById(ingredients, ingredientId), grams),
  }));
  return {
    ...state,
    run: { ...state.run, stage: "picked", picked },
    movements: appendMovements(state, movements, occurredAt),
  };
}

export function confirmProduction(
  state: DemoState,
  command: ConfirmProduction,
  occurredAt: string,
): DemoState {
  requireCurrentRun(state, command.productionDate);
  if (state.run.stage !== "picked") throw new ApiError("stage-out-of-order");
  const { products, ingredients } = currentCatalog(state);
  requireEachOnce(command.produced.map(({ productId }) => productId), idsOf(products));
  const produced = products.map((product) => {
    const units = unitsOf(command.produced, product.id);
    if (!isWholeNumber(units) || units > MAX_PRODUCED_UNITS) throw new ApiError("invalid-number");
    return { productId: product.id, units, unitCostCents: recipeCost(product, ingredients).unitCostCents };
  });
  const movements = produced.map(({ productId, units, unitCostCents }): NewMovement => ({
    kind: "production",
    productId,
    units,
    valueCents: units * unitCostCents,
  }));
  return {
    ...state,
    run: { ...state.run, stage: "produced", produced },
    movements: appendMovements(state, movements, occurredAt),
  };
}

export function confirmDispatch(state: DemoState, command: ConfirmDispatch, occurredAt: string): DemoState {
  requireCurrentRun(state, command.productionDate);
  if (state.run.stage !== "produced") throw new ApiError("stage-out-of-order");
  const { produced } = state.run;
  const { dispatched } = command;
  requireEachOnce(dispatched.map(orderKey), state.run.orders.map(orderKey));
  for (const { units } of dispatched) requireUnits(units);
  const dispatches = produced.map(({ productId, unitCostCents }): NewMovement => {
    if (dispatchBalance(produced, dispatched, productId) < 0) {
      throw new ApiError("dispatch-exceeds-production");
    }
    const units = -unitsOf(dispatched, productId);
    return { kind: "dispatch", productId, units, valueCents: units * unitCostCents };
  });
  const losses = runLosses(produced, dispatched).map(({ productId, units, lossCents }): NewMovement => ({
    kind: "loss",
    productId,
    units: -units,
    valueCents: -lossCents,
  }));
  return {
    ...state,
    run: { ...state.run, stage: "dispatched", dispatched },
    movements: appendMovements(state, [...dispatches, ...losses], occurredAt),
  };
}

function currentCatalog(state: DemoState) {
  return buildCatalog("en", state.priceChanges);
}

function idsOf(items: { id: string }[]): string[] {
  return items.map(({ id }) => id);
}

function appendMovements(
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

function requireCurrentRun({ run }: DemoState, productionDate: IsoDate): void {
  if (run.productionDate !== productionDate) throw new ApiError("stale-run");
}

function requireKnown(ids: string[], knownIds: string[]): void {
  const isRepeated = new Set(ids).size < ids.length;
  if (isRepeated || !ids.every((id) => knownIds.includes(id))) throw new ApiError("unknown-item");
}

function requireEachOnce(ids: string[], expectedIds: string[]): void {
  requireKnown(ids, expectedIds);
  if (ids.length < expectedIds.length) throw new ApiError("unknown-item");
}

function requireUnits(units: number): void {
  if (!isWholeNumber(units) || units > MAX_UNITS) throw new ApiError("invalid-number");
}

function requirePrice(cents: number): void {
  if (!isWholeNumber(cents) || cents > MAX_PRICE_CENTS) throw new ApiError("invalid-number");
}

function isWholeNumber(value: number): boolean {
  return Number.isInteger(value) && value >= 0;
}
