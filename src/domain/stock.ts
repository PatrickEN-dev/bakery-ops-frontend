import type { IsoDate } from "./calendar";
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

export type PricedItem = PurchaseItem & { packPriceCents: number };

export type OpenPurchase = {
  id: string;
  supplierId: string;
  placedAt: string;
  expectedOn: IsoDate;
  isRest: boolean;
  items: PricedItem[];
};

export type Receipt = {
  purchase: OpenPurchase;
  arrived: PricedItem[];
  movementIds: string[];
  balancesAfter: IngredientQuantity[];
  pricesBefore: Record<string, number>;
};

export type Arrival = { on: IsoDate; grams: number };

export type Stock = {
  balances: IngredientQuantity[];
  openPurchases: OpenPurchase[];
  receipts: Receipt[];
  movements: StockMovement[];
};

type CountDoubt = { packsIfCountedInPacks: number | null };

export function arrivalsOf(openPurchases: readonly OpenPurchase[], { id, packGrams }: Ingredient): Arrival[] {
  return openPurchases.flatMap(({ expectedOn, items }) =>
    items
      .filter(({ ingredientId }) => ingredientId === id)
      .map(({ packs }) => ({ on: expectedOn, grams: packs * packGrams })),
  );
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
