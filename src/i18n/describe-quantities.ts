import { findById, PRODUCT_KINDS, type Product, type ProductKind } from "@/domain/catalog";
import { totalUnits, type ProductQuantity } from "@/domain/production-run";
import type { Localization } from "./localization";

export function describeQuantities(
  { messages, format }: Localization,
  quantities: readonly ProductQuantity[],
  products: readonly Product[],
): string {
  const describeKind = (kind: ProductKind, units: number) => messages.unitsOfKind(kind, units, format.units(units));
  const parts = PRODUCT_KINDS.map((kind) => ({
    kind,
    units: totalUnits(quantities.filter(({ productId }) => findById(products, productId).kind === kind)),
  })).filter(({ units }) => units > 0);
  if (parts.length > 0) return format.list(parts.map(({ kind, units }) => describeKind(kind, units)));
  const [first] = quantities;
  return describeKind(first ? findById(products, first.productId).kind : "bread", 0);
}
