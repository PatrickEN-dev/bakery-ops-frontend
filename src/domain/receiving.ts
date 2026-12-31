import { findById, type Ingredient } from "./catalog";
import { gramsOf } from "./production-run";
import type { OpenPurchase, PricedItem, Receipt, Stock } from "./stock";
import { isUnusualChange } from "./unusual-change";

export type ArrivalDoubt = { ingredientId: string; about: "packs" | "price"; ordered: number; arrived: number };

export function arrivedCostCents(arrived: readonly PricedItem[]): number {
  return arrived.reduce((total, { packs, packPriceCents }) => total + packs * packPriceCents, 0);
}

export function restOf(purchase: OpenPurchase, arrived: readonly PricedItem[]): OpenPurchase | null {
  const items = purchase.items.flatMap((ordered) => {
    const item = arrivedItem(arrived, ordered.ingredientId);
    if (!item) return [ordered];
    const { ingredientId, packPriceCents } = item;
    return item.packs < ordered.packs ? [{ ingredientId, packs: ordered.packs - item.packs, packPriceCents }] : [];
  });
  return items.length > 0 ? { ...purchase, items, isRest: true } : null;
}

export function newPackPrices({ items }: OpenPurchase, arrived: readonly PricedItem[]): Record<string, number> {
  const paid = items.flatMap(({ ingredientId, packPriceCents, usualPriceCents = packPriceCents }) => {
    const item = arrivedItem(arrived, ingredientId);
    return item && item.packPriceCents !== usualPriceCents ? [[ingredientId, item.packPriceCents]] : [];
  });
  return Object.fromEntries(paid);
}

export function doubtsAboutArrival(
  { items }: Pick<OpenPurchase, "items">,
  arrived: readonly PricedItem[],
): ArrivalDoubt[] {
  return items.flatMap(({ ingredientId, packs, packPriceCents }) => {
    const item = arrivedItem(arrived, ingredientId);
    if (!item) return [];
    const doubts: ArrivalDoubt[] = [];
    if (item.packs > packs) doubts.push({ ingredientId, about: "packs", ordered: packs, arrived: item.packs });
    if (isUnusualChange(packPriceCents, item.packPriceCents))
      doubts.push({ ingredientId, about: "price", ordered: packPriceCents, arrived: item.packPriceCents });
    return doubts;
  });
}

export function canUndoReceipt(
  { purchase, arrived, balancesAfter, pricesBefore }: Receipt,
  { balances, openPurchases }: Pick<Stock, "balances" | "openPurchases">,
  ingredients: readonly Ingredient[],
): boolean {
  const isRestOpen = openPurchases.some(({ id }) => id === purchase.id);
  return (
    isRestOpen === (restOf(purchase, arrived) !== null) &&
    balancesAfter.every(({ ingredientId, grams }) => gramsOf(balances, ingredientId) === grams) &&
    arrived
      .filter(({ ingredientId }) => ingredientId in pricesBefore)
      .every(
        ({ ingredientId, packPriceCents }) => findById(ingredients, ingredientId).packPriceCents === packPriceCents,
      )
  );
}

function arrivedItem(arrived: readonly PricedItem[], ingredientId: string): PricedItem | undefined {
  return arrived.find((item) => item.ingredientId === ingredientId && item.packs > 0);
}
