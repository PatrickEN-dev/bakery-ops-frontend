import type { ApplyChanges } from "@/api/bakery-api";
import { ApiError } from "@/api/api-error";
import { findById } from "@/domain/catalog";
import { ingredientCostCents, MAX_PRICE_CENTS } from "@/domain/costing";
import { currentValue, targetKey, type DataChange, type DataKind } from "@/domain/data-change";
import { plannedDeliveryDates } from "@/domain/planning";
import { MAX_UNITS } from "@/domain/production-run";
import { MAX_STOCK_GRAMS } from "@/domain/stock";
import {
  appendMovements,
  balancesOf,
  currentCatalog,
  idsOf,
  requireCurrentRun,
  requireWholeNumber,
  type DemoState,
  type NewMovement,
} from "./demo-state";

const MAXIMUM: Record<DataKind, number> = {
  orders: MAX_UNITS,
  plan: MAX_UNITS,
  stock: MAX_STOCK_GRAMS,
  "pack-prices": MAX_PRICE_CENTS,
  "sale-prices": MAX_PRICE_CENTS,
};

export function applyChanges(state: DemoState, command: ApplyChanges, occurredAt: string): DemoState {
  const { productionDate, changes } = command;
  requireCurrentRun(state, productionDate);
  requireValidChanges(state, changes);
  return countStock(setPrices(setPlan(setOrders(state, changes), changes), changes), changes, occurredAt);
}

function requireValidChanges(state: DemoState, changes: readonly DataChange[]): void {
  const catalog = currentCatalog(state);
  const { run, planAdjustments } = state;
  const data = { run, planAdjustments, balances: balancesOf(state), catalog };
  const planDates = plannedDeliveryDates(run.productionDate);
  if (new Set(changes.map(({ target }) => targetKey(target))).size < changes.length) throw new ApiError("unknown-item");
  for (const { target, from, to } of changes) {
    const value = currentValue(data, target);
    const isKnownPlan =
      target.kind !== "plan" ||
      (planDates.includes(target.deliveryDate) && idsOf(catalog.products).includes(target.productId));
    if (value === undefined || !isKnownPlan) throw new ApiError("unknown-item");
    if (target.kind === "orders" && run.stage !== "open") throw new ApiError("run-locked");
    if (value !== from) throw new ApiError("stale-values");
    if (to !== null) requireWholeNumber(to, MAXIMUM[target.kind]);
    else if (target.kind !== "plan") throw new ApiError("invalid-number");
  }
}

function setOrders(state: DemoState, changes: readonly DataChange[]): DemoState {
  const units = new Map(changes.map(({ target, to }) => [targetKey(target), to]));
  const orders = state.run.orders.map((order) => ({
    ...order,
    units: units.get(targetKey({ ...order, kind: "orders" })) ?? order.units,
  }));
  return { ...state, run: { ...state.run, orders } };
}

function setPlan(state: DemoState, changes: readonly DataChange[]): DemoState {
  const changedKeys = changes.map(({ target }) => targetKey(target));
  const untouched = state.planAdjustments.filter(
    (adjustment) => !changedKeys.includes(targetKey({ ...adjustment, kind: "plan" })),
  );
  const adjustments = changes.flatMap(({ target, to }) =>
    target.kind === "plan" && to !== null
      ? [{ deliveryDate: target.deliveryDate, productId: target.productId, units: to }]
      : [],
  );
  return { ...state, planAdjustments: [...untouched, ...adjustments] };
}

function setPrices(state: DemoState, changes: readonly DataChange[]): DemoState {
  const packPrices = changes.flatMap(({ target, to }) =>
    target.kind === "pack-prices" && to !== null ? [[target.ingredientId, to]] : [],
  );
  const salePrices = changes.flatMap(({ target, to }) =>
    target.kind === "sale-prices" && to !== null ? [[target.productId, to]] : [],
  );
  const { packPricesCents, salePricesCents } = state.priceChanges;
  return {
    ...state,
    priceChanges: {
      packPricesCents: { ...packPricesCents, ...Object.fromEntries(packPrices) },
      salePricesCents: { ...salePricesCents, ...Object.fromEntries(salePrices) },
    },
  };
}

function countStock(state: DemoState, changes: readonly DataChange[], occurredAt: string): DemoState {
  const { ingredients } = currentCatalog(state);
  const movements = changes.flatMap(({ target, from, to }): NewMovement[] => {
    if (target.kind !== "stock" || from === null || to === null) return [];
    const { ingredientId } = target;
    const grams = to - from;
    const valueCents = ingredientCostCents(findById(ingredients, ingredientId), grams);
    return [{ kind: "count", ingredientId, grams, valueCents }];
  });
  return { ...state, movements: appendMovements(state, movements, occurredAt) };
}
