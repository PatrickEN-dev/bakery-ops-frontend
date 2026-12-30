import type {
  ApplyChanges,
  ConfirmDispatch,
  ConfirmPicking,
  ConfirmProduction,
  CountStock,
  PlacePurchase,
  ReceivePurchase,
  ReopenLastStep,
  SetOrderQuantities,
  SetPlannedQuantities,
  SetPrices,
} from "@/api/bakery-api";
import { ApiError } from "@/api/api-error";
import type { IsoDate } from "@/domain/calendar";
import { findById } from "@/domain/catalog";
import { ingredientCostCents, MAX_PRICE_CENTS, recipeCost } from "@/domain/costing";
import { currentValue, type DataChange } from "@/domain/data-change";
import { plannedDeliveryDates, plannedKey, type PlanAdjustment } from "@/domain/planning";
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
import {
  MAX_STOCK_GRAMS,
  type IngredientMovement,
  type OpenPurchase,
  type ProductMovement,
  type StockMovement,
} from "@/domain/stock";
import { buildCatalog, type PriceChanges } from "./catalog-data";

export type DemoState = {
  run: ProductionRun;
  planAdjustments: PlanAdjustment[];
  priceChanges: PriceChanges;
  openingBalances: IngredientQuantity[];
  openPurchases: OpenPurchase[];
  cancelledPurchases: OpenPurchase[];
  nextPurchaseNumber: number;
  movements: StockMovement[];
  stepMovementIds: Partial<Record<ConfirmedStage, string[]>>;
};

type ConfirmedStage = Exclude<ProductionRun["stage"], "open">;

type NewMovement = Omit<IngredientMovement, "id" | "occurredAt"> | Omit<ProductMovement, "id" | "occurredAt">;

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

export function setOrderQuantities(state: DemoState, command: SetOrderQuantities): DemoState {
  const { quantities } = command;
  requireCurrentRun(state, command.productionDate);
  if (state.run.stage !== "open") throw new ApiError("run-locked");
  requireKnown(quantities.map(orderKey), state.run.orders.map(orderKey));
  for (const { units } of quantities) requireUnits(units);
  const unitsByOrder = new Map(quantities.map((quantity) => [orderKey(quantity), quantity.units]));
  const orders = state.run.orders.map((order) => ({
    ...order,
    units: unitsByOrder.get(orderKey(order)) ?? order.units,
  }));
  return { ...state, run: { ...state.run, orders } };
}

export function setPlannedQuantities(state: DemoState, command: SetPlannedQuantities): DemoState {
  const { changes } = command;
  requireCurrentRun(state, command.productionDate);
  const productIds = idsOf(currentCatalog(state).products);
  const knownKeys = plannedDeliveryDates(command.productionDate).flatMap((deliveryDate) =>
    productIds.map((productId) => plannedKey({ deliveryDate, productId })),
  );
  const changedKeys = changes.map(plannedKey);
  requireKnown(changedKeys, knownKeys);
  const adjustments = changes.flatMap(({ units, ...planned }) => {
    if (units === null) return [];
    requireUnits(units);
    return [{ ...planned, units }];
  });
  const untouched = state.planAdjustments.filter((adjustment) => !changedKeys.includes(plannedKey(adjustment)));
  return { ...state, planAdjustments: [...untouched, ...adjustments] };
}

export function setPrices(state: DemoState, { packPrices, salePrices }: SetPrices): DemoState {
  const { ingredients, products } = currentCatalog(state);
  requireKnown(
    packPrices.map(({ ingredientId }) => ingredientId),
    idsOf(ingredients),
  );
  requireKnown(
    salePrices.map(({ productId }) => productId),
    idsOf(products),
  );
  for (const { packPriceCents } of packPrices) requirePrice(packPriceCents);
  for (const { salePriceCents } of salePrices) requirePrice(salePriceCents);
  const { packPricesCents, salePricesCents } = state.priceChanges;
  return {
    ...state,
    priceChanges: {
      packPricesCents: {
        ...packPricesCents,
        ...Object.fromEntries(packPrices.map((price) => [price.ingredientId, price.packPriceCents])),
      },
      salePricesCents: {
        ...salePricesCents,
        ...Object.fromEntries(salePrices.map((price) => [price.productId, price.salePriceCents])),
      },
    },
  };
}

export function placePurchase(state: DemoState, { supplierId, items }: PlacePurchase, placedAt: string): DemoState {
  if (items.length === 0) throw new ApiError("invalid-number");
  const { ingredients } = currentCatalog(state);
  const soldBySupplier = ingredients.filter((ingredient) => ingredient.supplierId === supplierId);
  requireKnown(
    items.map(({ ingredientId }) => ingredientId),
    idsOf(soldBySupplier),
  );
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

export function receivePurchase(
  state: DemoState,
  { purchaseId, items }: ReceivePurchase,
  occurredAt: string,
): DemoState {
  const purchase = requirePurchase(state.openPurchases, purchaseId);
  requireEachOnce(
    items.map(({ ingredientId }) => ingredientId),
    purchase.items.map(({ ingredientId }) => ingredientId),
  );
  for (const { packs } of items) requireUnits(packs);
  if (items.every(({ packs }) => packs === 0)) throw new ApiError("invalid-number");
  const packsByIngredient = new Map(items.map(({ ingredientId, packs }) => [ingredientId, packs]));
  const { ingredients } = currentCatalog(state);
  const movements = purchase.items.map(({ ingredientId, packPriceCents }): NewMovement => {
    const packs = packsByIngredient.get(ingredientId) ?? 0;
    return {
      kind: "purchase",
      ingredientId,
      grams: packs * findById(ingredients, ingredientId).packGrams,
      valueCents: packs * packPriceCents,
    };
  });
  return {
    ...state,
    openPurchases: state.openPurchases.filter(({ id }) => id !== purchaseId),
    movements: appendMovements(state, movements, occurredAt),
  };
}

export function cancelPurchase(state: DemoState, purchaseId: string): DemoState {
  const purchase = requirePurchase(state.openPurchases, purchaseId);
  return {
    ...state,
    openPurchases: state.openPurchases.filter(({ id }) => id !== purchaseId),
    cancelledPurchases: [...state.cancelledPurchases, purchase],
  };
}

export function restorePurchase(state: DemoState, purchaseId: string): DemoState {
  const purchase = requirePurchase(state.cancelledPurchases, purchaseId);
  return {
    ...state,
    openPurchases: [...state.openPurchases, purchase],
    cancelledPurchases: state.cancelledPurchases.filter(({ id }) => id !== purchaseId),
  };
}

export function countStock(state: DemoState, { counts }: CountStock, occurredAt: string): DemoState {
  const { ingredients } = currentCatalog(state);
  requireKnown(
    counts.map(({ ingredientId }) => ingredientId),
    idsOf(ingredients),
  );
  const balances = balancesOf(state);
  const movements = counts.map(({ ingredientId, grams: countedGrams }): NewMovement => {
    if (!isWholeNumber(countedGrams) || countedGrams > MAX_STOCK_GRAMS) throw new ApiError("invalid-number");
    const grams = countedGrams - gramsOf(balances, ingredientId);
    const valueCents = ingredientCostCents(findById(ingredients, ingredientId), grams);
    return { kind: "count", ingredientId, grams, valueCents };
  });
  return { ...state, movements: appendMovements(state, movements, occurredAt) };
}

export function applyChanges(state: DemoState, command: ApplyChanges, occurredAt: string): DemoState {
  const { productionDate, changes } = command;
  requireCurrentRun(state, productionDate);
  requireCurrentValues(state, changes);
  const quantities = changes.flatMap(({ target, to }) =>
    target.kind === "orders" ? [{ ...target, units: requireValue(to) }] : [],
  );
  const planned = changes.flatMap(({ target, to }) =>
    target.kind === "plan" ? [{ deliveryDate: target.deliveryDate, productId: target.productId, units: to }] : [],
  );
  const counts = changes.flatMap(({ target, to }) =>
    target.kind === "stock" ? [{ ...target, grams: requireValue(to) }] : [],
  );
  const packPrices = changes.flatMap(({ target, to }) =>
    target.kind === "pack-prices" ? [{ ...target, packPriceCents: requireValue(to) }] : [],
  );
  const salePrices = changes.flatMap(({ target, to }) =>
    target.kind === "sale-prices" ? [{ ...target, salePriceCents: requireValue(to) }] : [],
  );
  const withOrders = quantities.length > 0 ? setOrderQuantities(state, { productionDate, quantities }) : state;
  const withPlan = setPlannedQuantities(withOrders, { productionDate, changes: planned });
  return countStock(setPrices(withPlan, { packPrices, salePrices }), { counts }, occurredAt);
}

export function confirmPicking(state: DemoState, command: ConfirmPicking, occurredAt: string): DemoState {
  requireCurrentRun(state, command.productionDate);
  if (state.run.stage !== "open") throw new ApiError("stage-out-of-order");
  const { ingredients } = currentCatalog(state);
  requireEachOnce(
    command.picked.map(({ ingredientId }) => ingredientId),
    idsOf(ingredients),
  );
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
  return confirmStep(state, { ...state.run, stage: "picked", picked }, movements, occurredAt);
}

export function confirmProduction(state: DemoState, command: ConfirmProduction, occurredAt: string): DemoState {
  requireCurrentRun(state, command.productionDate);
  if (state.run.stage !== "picked") throw new ApiError("stage-out-of-order");
  const { products, ingredients } = currentCatalog(state);
  requireEachOnce(
    command.produced.map(({ productId }) => productId),
    idsOf(products),
  );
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
  return confirmStep(state, { ...state.run, stage: "produced", produced }, movements, occurredAt);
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
  return confirmStep(state, { ...state.run, stage: "dispatched", dispatched }, [...dispatches, ...losses], occurredAt);
}

export function reopenLastStep(state: DemoState, command: ReopenLastStep, occurredAt: string): DemoState {
  requireCurrentRun(state, command.productionDate);
  const { stage } = state.run;
  if (stage === "open") throw new ApiError("stage-out-of-order");
  const undoneIds = state.stepMovementIds[stage] ?? [];
  const corrections = state.movements.filter(({ id }) => undoneIds.includes(id)).map(reversed);
  return {
    ...state,
    run: withoutLastStep(state.run),
    movements: appendMovements(state, corrections, occurredAt),
  };
}

function withoutLastStep(run: ProductionRun): ProductionRun {
  const { productionDate, orders } = run;
  if (run.stage === "dispatched") {
    return { productionDate, orders, stage: "produced", picked: run.picked, produced: run.produced };
  }
  if (run.stage === "produced") return { productionDate, orders, stage: "picked", picked: run.picked };
  return { productionDate, orders, stage: "open" };
}

function reversed(movement: StockMovement): NewMovement {
  const valueCents = -movement.valueCents;
  return "ingredientId" in movement
    ? { kind: "correction", ingredientId: movement.ingredientId, grams: -movement.grams, valueCents }
    : { kind: "correction", productId: movement.productId, units: -movement.units, valueCents };
}

function confirmStep(
  state: DemoState,
  run: ProductionRun & { stage: ConfirmedStage },
  newMovements: NewMovement[],
  occurredAt: string,
): DemoState {
  const movements = appendMovements(state, newMovements, occurredAt);
  const recordedIds = movements.slice(state.movements.length).map(({ id }) => id);
  return { ...state, run, movements, stepMovementIds: { ...state.stepMovementIds, [run.stage]: recordedIds } };
}

function currentCatalog(state: DemoState) {
  return buildCatalog("en", state.priceChanges);
}

function idsOf(items: { id: string }[]): string[] {
  return items.map(({ id }) => id);
}

function requirePurchase(purchases: OpenPurchase[], purchaseId: string): OpenPurchase {
  const purchase = purchases.find(({ id }) => id === purchaseId);
  if (!purchase) throw new ApiError("purchase-not-found");
  return purchase;
}

function appendMovements({ movements }: DemoState, newMovements: NewMovement[], occurredAt: string): StockMovement[] {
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

function requireCurrentValues(state: DemoState, changes: readonly DataChange[]): void {
  const { run, planAdjustments } = state;
  const data = { run, planAdjustments, balances: balancesOf(state), catalog: currentCatalog(state) };
  for (const { target, from } of changes) {
    const value = currentValue(data, target);
    if (value === undefined) throw new ApiError("unknown-item");
    if (value !== from) throw new ApiError("stale-values");
  }
}

function requireValue(value: number | null): number {
  if (value === null) throw new ApiError("invalid-number");
  return value;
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
