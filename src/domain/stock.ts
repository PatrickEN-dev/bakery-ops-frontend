import type { Ingredient } from "./catalog";
import type { IngredientQuantity } from "./production-run";

export type IngredientMovement = {
  id: string;
  occurredAt: string;
  kind: "purchase" | "picking";
  ingredientId: string;
  grams: number;
  valueCents: number;
};

export type ProductMovement = {
  id: string;
  occurredAt: string;
  kind: "production" | "dispatch" | "loss";
  productId: string;
  units: number;
  valueCents: number;
};

export type StockMovement = IngredientMovement | ProductMovement;

export type PurchaseItem = { ingredientId: string; packs: number };

export type OrderedItem = PurchaseItem & { packPriceCents: number };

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

export function orderedGrams(openPurchases: readonly OpenPurchase[], ingredient: Ingredient): number {
  return openPurchases
    .flatMap(({ items }) => items)
    .filter(({ ingredientId }) => ingredientId === ingredient.id)
    .reduce((total, { packs }) => total + packs * ingredient.packGrams, 0);
}
