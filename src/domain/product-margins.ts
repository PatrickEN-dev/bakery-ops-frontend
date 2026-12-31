import type { Catalog, Product } from "./catalog";
import { rawMaterialMargin, recipeCost } from "./costing";
import { periodBefore, type DeliveryRecord, type Period } from "./history";
import { summarizeResults } from "./results";

const CLEAR_DROP_POINTS = 10;

export type ProductAtALoss = { product: Product; unitCostCents: number };

export type SmallerMargin = { product: Product; rate: number; rateBefore: number };

export function productsAtALoss({
  products,
  ingredients,
}: Pick<Catalog, "products" | "ingredients">): ProductAtALoss[] {
  return products
    .map((product) => ({ product, unitCostCents: recipeCost(product, ingredients).unitCostCents }))
    .filter(({ product, unitCostCents }) => rawMaterialMargin(product.salePriceCents, unitCostCents).marginCents <= 0);
}

export function productsWithSmallerMargin(
  paired: readonly DeliveryRecord[],
  products: readonly Product[],
  period: Period,
): SmallerMargin[] {
  return products
    .flatMap((product) => {
      const own = paired.filter(({ productId }) => productId === product.id);
      const current = summarizeResults(own, period);
      const before = summarizeResults(own, periodBefore(period));
      const wasSold = current.salesCents > 0 && before.salesCents > 0;
      return wasSold ? [{ product, rate: current.marginRate, rateBefore: before.marginRate }] : [];
    })
    .filter(({ rate, rateBefore }) => Math.round((rateBefore - rate) * 100) >= CLEAR_DROP_POINTS)
    .toSorted((a, b) => b.rateBefore - b.rate - (a.rateBefore - a.rate));
}
