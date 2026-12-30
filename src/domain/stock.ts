import type { Ingredient } from "./catalog";
import type { IngredientQuantity } from "./production-run";
import { GRAMS_PER_KILOGRAM } from "./units";
import { isUnusualChange } from "./unusual-change";

export const MAX_STOCK_GRAMS = 99_999_000;

export type IngredientMovement = {
  id: string;
  occurredAt: string;
  kind: "purchase" | "picking" | "count" | "correction";
  ingredientId: string;
  grams: number;
  valueCents: number;
};

export type ProductMovement = {
  id: string;
  occurredAt: string;
  kind: "production" | "dispatch" | "loss" | "correction";
  productId: string;
  units: number;
  valueCents: number;
};

export type StockMovement = IngredientMovement | ProductMovement;

export type PurchaseItem = { ingredientId: string; packs: number };

type OrderedItem = PurchaseItem & { packPriceCents: number };

export type OpenPurchase = {
  id: string;
  supplierId: string;
  placedAt: string;
  items: OrderedItem[];
};

export type Stock = {
  balances: IngredientQuantity[];
  openPurchases: OpenPurchase[];
  movements: StockMovement[];
};

type CountDoubt = { packsIfCountedInPacks: number | null };

export function orderedGrams(openPurchases: readonly OpenPurchase[], ingredient: Ingredient): number {
  return openPurchases
    .flatMap(({ items }) => items)
    .filter(({ ingredientId }) => ingredientId === ingredient.id)
    .reduce((total, { packs }) => total + packs * ingredient.packGrams, 0);
}

export function doubtAboutCount(
  { packGrams }: Pick<Ingredient, "packGrams">,
  gramsBefore: number,
  countedGrams: number,
): CountDoubt | null {
  const isStrange = Math.abs(countedGrams - gramsBefore) >= packGrams && isUnusualChange(gramsBefore, countedGrams);
  if (gramsBefore === 0 || !isStrange) return null;
  const packs = countedGrams / GRAMS_PER_KILOGRAM;
  const packsInGrams = packs * packGrams;
  const wereProbablyPacks =
    Number.isInteger(packs) && packsInGrams <= MAX_STOCK_GRAMS && !isUnusualChange(gramsBefore, packsInGrams);
  return { packsIfCountedInPacks: wereProbablyPacks ? packs : null };
}
