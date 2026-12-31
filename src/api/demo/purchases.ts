import type { PlacePurchase, ReceivePurchase } from "@/api/bakery-api";
import { ApiError } from "@/api/api-error";
import { arrivalDate, bakeryDateOf, isRealDate } from "@/domain/calendar";
import { findById } from "@/domain/catalog";
import { MAX_PRICE_CENTS } from "@/domain/costing";
import type { DataChange } from "@/domain/data-change";
import { MAX_UNITS } from "@/domain/production-run";
import { canUndoReceipt, newPackPrices, restOf } from "@/domain/receiving";
import type { OpenPurchase, Receipt } from "@/domain/stock";
import { applyChanges } from "./apply-changes";
import {
  appendMovements,
  balancesOf,
  correctionsOf,
  currentCatalog,
  idsOf,
  requireEachOnce,
  requireKnown,
  requireWholeNumber,
  type DemoState,
  type NewMovement,
} from "./demo-state";
import { datePrices } from "./price-dates";

export function nextPurchaseId({ nextPurchaseNumber }: DemoState): string {
  return `purchase-${nextPurchaseNumber}`;
}

export function placePurchase(
  state: DemoState,
  { supplierId, items, isHere = false }: PlacePurchase,
  placedAt: string,
): DemoState {
  const { productionDate } = state.run;
  if (items.length === 0) throw new ApiError("nothing-bought");
  const { suppliers, ingredients } = currentCatalog(state);
  const soldBySupplier = ingredients.filter((ingredient) => ingredient.supplierId === supplierId);
  requireKnown(
    items.map(({ ingredientId }) => ingredientId),
    idsOf(soldBySupplier),
  );
  for (const { packs, packPriceCents } of items) {
    if (packs === 0 || packPriceCents === 0) throw new ApiError("invalid-number");
    requireWholeNumber(packs, MAX_UNITS);
    if (packPriceCents !== undefined) requireWholeNumber(packPriceCents, MAX_PRICE_CENTS);
  }
  const purchase: OpenPurchase = {
    id: nextPurchaseId(state),
    supplierId,
    placedAt,
    expectedOn: isHere ? productionDate : arrivalDate(productionDate, findById(suppliers, supplierId).leadDays),
    isRest: false,
    items: items.map(({ ingredientId, packs, packPriceCents: agreedPriceCents }) => {
      const { packPriceCents: usualPriceCents } = findById(ingredients, ingredientId);
      const packPriceCents = agreedPriceCents ?? usualPriceCents;
      return { ingredientId, packs, packPriceCents, ...(packPriceCents !== usualPriceCents && { usualPriceCents }) };
    }),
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
  const today = bakeryDateOf(new Date(occurredAt));
  for (const { packs, expiresOn } of items) {
    requireWholeNumber(packs, MAX_UNITS);
    if (expiresOn && (!isRealDate(expiresOn) || expiresOn < today)) throw new ApiError("already-expired");
  }
  const arrived = items.filter(({ packs }) => packs > 0);
  if (arrived.length === 0) throw new ApiError("nothing-arrived");
  const { ingredients } = currentCatalog(state);
  const newMovements = arrived.map(({ ingredientId, packs, packPriceCents, expiresOn, lotCode }): NewMovement => ({
    kind: "purchase",
    ingredientId,
    grams: packs * findById(ingredients, ingredientId).packGrams,
    valueCents: packs * packPriceCents,
    supplierId: purchase.supplierId,
    lot: { expiresOn: expiresOn || null, code: lotCode?.trim() || null },
  }));
  const movements = appendMovements(state, newMovements, occurredAt);
  const rest = restOf(purchase, arrived);
  const prices = newPackPrices(purchase, arrived);
  const receipt: Receipt = {
    purchase,
    arrived,
    movementIds: idsOf(movements.slice(state.movements.length)),
    balancesAfter: balancesOf({ ...state, movements }).filter(({ ingredientId }) =>
      arrived.some((item) => item.ingredientId === ingredientId),
    ),
    pricesBefore: Object.fromEntries(Object.keys(prices).map((id) => [id, findById(ingredients, id).packPriceCents])),
    pricedOnBefore: Object.fromEntries(
      arrived.map(({ ingredientId }) => [ingredientId, findById(ingredients, ingredientId).pricedOn]),
    ),
  };
  const received = {
    ...state,
    movements,
    openPurchases: state.openPurchases.flatMap((open) => (open.id === purchaseId ? (rest ?? []) : open)),
    receipts: [...state.receipts, receipt],
  };
  return datePrices(setPackPrices(received, prices, occurredAt), ({ id, packPriceCents, pricedOn }) =>
    arrived.some((item) => item.ingredientId === id && item.packPriceCents === packPriceCents) ? today : pricedOn,
  );
}

export function undoReceipt(state: DemoState, purchaseId: string, occurredAt: string): DemoState {
  const { openPurchases, receipts } = state;
  const receipt = receipts.findLast(({ purchase }) => purchase.id === purchaseId);
  const stock = { balances: balancesOf(state), openPurchases };
  if (!receipt || !canUndoReceipt(receipt, stock, currentCatalog(state).ingredients)) {
    throw new ApiError("receipt-used");
  }
  const undone = {
    ...state,
    movements: appendMovements(state, correctionsOf(state, receipt.movementIds), occurredAt),
    openPurchases: [...openPurchases.filter(({ id }) => id !== purchaseId), receipt.purchase],
    receipts: receipts.filter((other) => other !== receipt),
  };
  const { pricesBefore, pricedOnBefore } = receipt;
  return datePrices(setPackPrices(undone, pricesBefore, occurredAt), ({ id, pricedOn }) =>
    id in pricedOnBefore ? pricedOnBefore[id] : pricedOn,
  );
}

function setPackPrices(state: DemoState, prices: Record<string, number>, occurredAt: string): DemoState {
  const { ingredients } = currentCatalog(state);
  const changes = Object.entries(prices).map(([ingredientId, to]): DataChange => ({
    target: { kind: "pack-prices", ingredientId },
    from: findById(ingredients, ingredientId).packPriceCents,
    to,
  }));
  return applyChanges(state, { productionDate: state.run.productionDate, changes }, occurredAt);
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
  const { suppliers, ingredients } = currentCatalog(state);
  requireKnown([purchase.supplierId], idsOf(suppliers));
  requireKnown(
    purchase.items.map(({ ingredientId }) => ingredientId),
    idsOf(ingredients),
  );
  return {
    ...state,
    openPurchases: [...state.openPurchases, purchase],
    cancelledPurchases: state.cancelledPurchases.filter(({ id }) => id !== purchaseId),
  };
}

function requirePurchase(purchases: OpenPurchase[], purchaseId: string): OpenPurchase {
  const purchase = purchases.find(({ id }) => id === purchaseId);
  if (!purchase) throw new ApiError("purchase-not-found");
  return purchase;
}
