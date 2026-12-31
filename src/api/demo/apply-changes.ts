import type { ApplyChanges } from "@/api/bakery-api";
import { ApiError } from "@/api/api-error";
import { previousProductionDate } from "@/domain/calendar";
import { findById, isBread } from "@/domain/catalog";
import { ingredientCostCents } from "@/domain/costing";
import { currentValue, isAcceptedValue, targetKey, type DataChange } from "@/domain/data-change";
import { MAX_PLAN_NOTE_LENGTH, noteOf, plannedDeliveryDates, type PlanNoteChange } from "@/domain/planning";
import type { ProductQuantity } from "@/domain/production-run";
import { isSpecial, linesOfSpecialOrder, type SpecialOrder } from "@/domain/special-order";
import {
  appendMovements,
  balancesOf,
  currentCatalog,
  correctionsOf,
  currentRun,
  idsOf,
  requireCurrentRun,
  type DemoState,
  type NewMovement,
} from "./demo-state";

export function applyChanges(state: DemoState, command: ApplyChanges, occurredAt: string): DemoState {
  const { productionDate, changes, planNote } = command;
  requireCurrentRun(state, productionDate);
  requireValidChanges(state, changes);
  const noted = planNote ? setPlanNote(state, planNote) : state;
  return countStock(setPrices(setPlan(setOrders(noted, changes), changes), changes), changes, occurredAt);
}

function setPlanNote(state: DemoState, { night, before, after }: PlanNoteChange): DemoState {
  const plannedNights = plannedDeliveryDates(state.run.productionDate).map(previousProductionDate);
  if (!plannedNights.includes(night) || after.length > MAX_PLAN_NOTE_LENGTH) throw new ApiError("unknown-item");
  if (noteOf(state.planNotes, night) !== before) throw new ApiError("stale-values");
  const others = state.planNotes.filter((note) => note.night !== night);
  return { ...state, planNotes: after === "" ? others : [...others, { night, text: after }] };
}

function requireValidChanges(state: DemoState, changes: readonly DataChange[]): void {
  const catalog = currentCatalog(state);
  const { planAdjustments } = state;
  const run = currentRun(state);
  const data = { run, planAdjustments, balances: balancesOf(state), catalog };
  const planDates = plannedDeliveryDates(run.productionDate);
  if (new Set(changes.map(({ target }) => targetKey(target))).size < changes.length) throw new ApiError("unknown-item");
  for (const { target, from, to } of changes) {
    const value = currentValue(data, target);
    const isKnownPlan =
      target.kind !== "plan" ||
      (planDates.includes(target.deliveryDate) && idsOf(catalog.products.filter(isBread)).includes(target.productId));
    if (value === undefined || !isKnownPlan) throw new ApiError("unknown-item");
    if (target.kind === "orders" && run.stage !== "open") throw new ApiError("run-locked");
    if (value !== from) throw new ApiError("stale-values");
    const isAccepted = to === null ? target.kind === "plan" : Number.isInteger(to) && isAcceptedValue(target.kind, to);
    if (!isAccepted) throw new ApiError("invalid-number");
  }
}

function setOrders(state: DemoState, changes: readonly DataChange[]): DemoState {
  const units = new Map(changes.map(({ target, to }) => [targetKey(target), to]));
  const run = currentRun(state);
  const orders = run.orders.map((order) => ({
    ...order,
    units: units.get(targetKey({ ...order, kind: "orders" })) ?? order.units,
  }));
  return {
    ...state,
    run: { ...state.run, orders: orders.filter((order) => !isSpecial(order, state.specialOrders)) },
    specialOrders: state.specialOrders.map((specialOrder) => {
      const lines = linesOfSpecialOrder(specialOrder, state.specialOrders, { ...run, orders });
      return lines.length > 0 ? withUnits(specialOrder, lines) : specialOrder;
    }),
  };
}

function withUnits(order: SpecialOrder, lines: readonly ProductQuantity[]): SpecialOrder {
  const items = lines.filter(({ units }) => units > 0).map(({ productId, units }) => ({ productId, units }));
  return { ...order, items: items.length > 0 ? items : order.items.map((item) => ({ ...item, units: 0 })) };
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
  const prices = new Map(changes.map(({ target, to }) => [targetKey(target), to]));
  const products = state.catalogItems.products.map((product) => ({
    ...product,
    salePriceCents: prices.get(targetKey({ kind: "sale-prices", productId: product.id })) ?? product.salePriceCents,
  }));
  const ingredients = state.catalogItems.ingredients.map((ingredient) => ({
    ...ingredient,
    packPriceCents:
      prices.get(targetKey({ kind: "pack-prices", ingredientId: ingredient.id })) ?? ingredient.packPriceCents,
  }));
  return { ...state, catalogItems: { ...state.catalogItems, products, ingredients } };
}

function countStock(state: DemoState, changes: readonly DataChange[], occurredAt: string): DemoState {
  const { ingredients } = currentCatalog(state);
  const movements = changes.flatMap(({ target, from, to, reason = "unknown" }): NewMovement[] => {
    if (target.kind !== "stock" || from === null || to === null) return [];
    const { ingredientId } = target;
    const grams = to - from;
    const valueCents = ingredientCostCents(findById(ingredients, ingredientId), grams);
    const latest = state.movements.findLast(
      (movement) => "ingredientId" in movement && movement.ingredientId === ingredientId,
    );
    if (latest?.kind === "count" && latest.grams === -grams) return correctionsOf(state, [latest.id]);
    return [{ kind: "count", ingredientId, grams, valueCents, reason: grams < 0 ? reason : undefined }];
  });
  return { ...state, movements: appendMovements(state, movements, occurredAt) };
}
