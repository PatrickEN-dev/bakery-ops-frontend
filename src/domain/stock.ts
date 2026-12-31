import type { IsoDate } from "./calendar";
import type { Ingredient } from "./catalog";
import type { IngredientQuantity } from "./production-run";
import { GRAMS_PER_KILOGRAM } from "./units";
import { isUnusualChange } from "./unusual-change";

export const MAX_STOCK_GRAMS = 99_999_000;

export const STOCK_LOSS_REASONS = ["expired", "damaged", "spoiled", "miscounted", "unknown"] as const;

export type StockLossReason = (typeof STOCK_LOSS_REASONS)[number];

type LotLabel = { expiresOn: IsoDate | null; code: string | null };

export type Lot = LotLabel & {
  id: string;
  ingredientId: string;
  receivedOn: IsoDate | null;
  grams: number;
  uses: { movementId: string; productionDate: IsoDate; grams: number }[];
};

export type IngredientMovement = {
  id: string;
  occurredAt: string;
  kind: "purchase" | "picking" | "count" | "correction";
  ingredientId: string;
  grams: number;
  valueCents: number;
  lot?: LotLabel;
  reason?: StockLossReason;
  supplierId?: string;
  productionDate?: IsoDate;
  undoes?: string;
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

export type PurchaseItem = { ingredientId: string; packs: number; packPriceCents?: number };

export type PricedItem = PurchaseItem & { packPriceCents: number; usualPriceCents?: number };

export type ArrivedItem = PricedItem & { expiresOn?: IsoDate; lotCode?: string };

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
  arrived: ArrivedItem[];
  movementIds: string[];
  balancesAfter: IngredientQuantity[];
  pricesBefore: Record<string, number>;
  pricedOnBefore: Record<string, IsoDate | undefined>;
};

export type Arrival = { on: IsoDate; grams: number };

export type Stock = {
  balances: IngredientQuantity[];
  openPurchases: OpenPurchase[];
  receipts: Receipt[];
  movements: StockMovement[];
  lots: Lot[];
};

export type CountDoubt = { packsIfCountedInPacks: number | null };

export function arrivalsOf(openPurchases: readonly OpenPurchase[], { id, packGrams }: Ingredient): Arrival[] {
  return openPurchases.flatMap(({ expectedOn, items }) =>
    items
      .filter(({ ingredientId }) => ingredientId === id)
      .map(({ packs }) => ({ on: expectedOn, grams: packs * packGrams })),
  );
}

export function isOnTheWay(ingredientId: string, openPurchases: readonly OpenPurchase[]): boolean {
  return openPurchases.some(({ items }) => items.some((item) => item.ingredientId === ingredientId));
}

export function undoneMovementIds(movements: readonly StockMovement[]): Set<string> {
  return new Set(movements.flatMap((movement) => ("undoes" in movement && movement.undoes ? movement.undoes : [])));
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
