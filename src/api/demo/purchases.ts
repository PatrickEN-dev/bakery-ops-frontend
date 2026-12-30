import type { PlacePurchase, ReceivePurchase } from "@/api/bakery-api";
import { ApiError } from "@/api/api-error";
import { arrivalDate } from "@/domain/calendar";
import { findById } from "@/domain/catalog";
import { MAX_UNITS } from "@/domain/production-run";
import type { OpenPurchase } from "@/domain/stock";
import {
  appendMovements,
  currentCatalog,
  idsOf,
  requireEachOnce,
  requireKnown,
  requireWholeNumber,
  type DemoState,
  type NewMovement,
} from "./demo-state";

export function nextPurchaseId({ nextPurchaseNumber }: DemoState): string {
  return `purchase-${nextPurchaseNumber}`;
}

export function placePurchase(state: DemoState, { supplierId, items }: PlacePurchase, placedAt: string): DemoState {
  if (items.length === 0) throw new ApiError("nothing-bought");
  const { suppliers, ingredients } = currentCatalog(state);
  const soldBySupplier = ingredients.filter((ingredient) => ingredient.supplierId === supplierId);
  requireKnown(
    items.map(({ ingredientId }) => ingredientId),
    idsOf(soldBySupplier),
  );
  for (const { packs } of items) {
    if (packs === 0) throw new ApiError("invalid-number");
    requireWholeNumber(packs, MAX_UNITS);
  }
  const purchase: OpenPurchase = {
    id: nextPurchaseId(state),
    supplierId,
    placedAt,
    expectedOn: arrivalDate(state.run.productionDate, findById(suppliers, supplierId).leadDays),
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
  for (const { packs } of items) requireWholeNumber(packs, MAX_UNITS);
  if (items.every(({ packs }) => packs === 0)) throw new ApiError("nothing-arrived");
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

function requirePurchase(purchases: OpenPurchase[], purchaseId: string): OpenPurchase {
  const purchase = purchases.find(({ id }) => id === purchaseId);
  if (!purchase) throw new ApiError("purchase-not-found");
  return purchase;
}
