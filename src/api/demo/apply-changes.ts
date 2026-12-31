import type { ApplyChanges } from "@/api/bakery-api";
import { ApiError } from "@/api/api-error";
import { bakeryDateOf, previousProductionDate, type IsoDate } from "@/domain/calendar";
import { findById, isBread, type Ingredient } from "@/domain/catalog";
import { replaceItem } from "@/domain/catalog-change";
import { ingredientCostCents } from "@/domain/costing";
import { currentValue, isAcceptedValue, targetKey, type DataChange } from "@/domain/data-change";
import { lastDeliveryDay } from "@/domain/history";
import type { LateOrder } from "@/domain/night-floor";
import { haveOrdersClosed } from "@/domain/order-deadline";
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
import { recordSales, reportedHistory } from "./leftovers";

export function applyChanges(
  state: DemoState,
  command: ApplyChanges,
  occurredAt: string,
  pricedBefore: readonly Ingredient[] = currentCatalog(state).ingredients,
): DemoState {
  const { productionDate, changes, planNote } = command;
  requireCurrentRun(state, productionDate);
  requireValidChanges(state, changes, occurredAt);
  const noted = planNote ? setPlanNote(state, planNote) : state;
  const withSales = recordSales(noted, changes);
  const withPlan = setPlan(setOrders(withSales, changes), changes);
  const withLate = noteLateOrders(withPlan, changes, occurredAt);
  return countStock(setPrices(withLate, changes, occurredAt), changes, occurredAt, pricedBefore);
}

function setPlanNote(state: DemoState, { night, before, after }: PlanNoteChange): DemoState {
  const plannedNights = plannedDeliveryDates(state.run, state.workDays).map((date) =>
    previousProductionDate(date, state.workDays),
  );
  if (!plannedNights.includes(night) || after.length > MAX_PLAN_NOTE_LENGTH) throw new ApiError("unknown-item");
  if (noteOf(state.planNotes, night) !== before) throw new ApiError("stale-values");
  const others = state.planNotes.filter((note) => note.night !== night);
  return { ...state, planNotes: after === "" ? others : [...others, { night, text: after }] };
}

function requireValidChanges(state: DemoState, changes: readonly DataChange[], occurredAt: string): void {
  const catalog = currentCatalog(state);
  const { planAdjustments } = state;
  const run = currentRun(state);
  const data = { run, planAdjustments, balances: balancesOf(state), history: reportedHistory(state), catalog };
  const planDates = plannedDeliveryDates(run, state.workDays);
  const deliveredUntil = lastDeliveryDay(run.productionDate, new Date(occurredAt));
  if (new Set(changes.map(({ target }) => targetKey(target))).size < changes.length) throw new ApiError("unknown-item");
  for (const { target, from, to } of changes) {
    const value = currentValue(data, target);
    const isKnownPlan =
      target.kind !== "plan" ||
      (planDates.includes(target.deliveryDate) && idsOf(catalog.products.filter(isBread)).includes(target.productId));
    const isStillAhead = target.kind === "sales" && target.deliveryDate > deliveredUntil;
    if (value === undefined || !isKnownPlan || isStillAhead) throw new ApiError("unknown-item");
    if (target.kind === "orders" && run.stage !== "open") throw new ApiError("run-locked");
    if (value !== from) throw new ApiError("stale-values");
    const canBeEmpty = target.kind === "plan" || target.kind === "sales";
    const isAccepted = to === null ? canBeEmpty : Number.isInteger(to) && isAcceptedValue(target.kind, to);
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

function noteLateOrders(state: DemoState, changes: readonly DataChange[], at: string): DemoState {
  const { run, orderDeadline, floor } = state;
  if (!haveOrdersClosed(run.productionDate, orderDeadline, new Date(at))) return state;
  const lateOrders = changes.reduce((noted, { target, from, to }) => {
    if (target.kind !== "orders" || from === null || to === null) return noted;
    const { customerId, productId } = target;
    const isOfTheLine = (one: LateOrder) => one.customerId === customerId && one.productId === productId;
    const before = noted.find(isOfTheLine)?.before ?? from;
    const others = noted.filter((one) => !isOfTheLine(one));
    return before === to ? others : [...others, { customerId, productId, before, after: to, at }];
  }, floor.lateOrders);
  return { ...state, floor: { ...floor, lateOrders } };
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

function setPrices(state: DemoState, changes: readonly DataChange[], occurredAt: string): DemoState {
  const prices = new Map(changes.map(({ target, to }) => [targetKey(target), to]));
  const products = state.catalogItems.products.map((product) => ({
    ...product,
    salePriceCents: prices.get(targetKey({ kind: "sale-prices", productId: product.id })) ?? product.salePriceCents,
  }));
  const today = bakeryDateOf(new Date(occurredAt));
  return state.catalogItems.ingredients.reduce<DemoState>(
    (current, { id }) => {
      const packPriceCents = prices.get(targetKey({ kind: "pack-prices", ingredientId: id }));
      return packPriceCents ? setPackPrice(current, id, packPriceCents, today) : current;
    },
    { ...state, catalogItems: { ...state.catalogItems, products } },
  );
}

function setPackPrice(state: DemoState, ingredientId: string, packPriceCents: number, today: IsoDate): DemoState {
  const { catalogItems, earlierPrices } = state;
  const before = findById(catalogItems.ingredients, ingredientId);
  const earlier = earlierPrices.findLast((price) => price.ingredientId === ingredientId);
  const isUndone = before.pricedOn === today && earlier?.packPriceCents === packPriceCents;
  const after = { ...before, packPriceCents, pricedOn: isUndone ? earlier.pricedOn : today };
  return {
    ...state,
    catalogItems: { ...catalogItems, ingredients: replaceItem(catalogItems.ingredients, ingredientId, after) },
    earlierPrices: isUndone
      ? earlierPrices.filter((price) => price !== earlier)
      : [...earlierPrices, { ingredientId, packPriceCents: before.packPriceCents, pricedOn: before.pricedOn }],
  };
}

function countStock(
  state: DemoState,
  changes: readonly DataChange[],
  occurredAt: string,
  ingredients: readonly Ingredient[],
): DemoState {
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
