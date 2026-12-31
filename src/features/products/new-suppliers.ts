import type { Ingredient, Supplier } from "@/domain/catalog";

export function newSuppliersOf(
  newIngredients: readonly Ingredient[],
  knownSuppliers: readonly Supplier[],
  typedSuppliers: readonly Supplier[],
): Supplier[] {
  const ids = new Set(newIngredients.map(({ supplierId }) => supplierId));
  return [...ids]
    .filter((id) => !knownSuppliers.some((supplier) => supplier.id === id))
    .map((id) => typedSuppliers.find((supplier) => supplier.id === id) ?? { id, name: "", leadDays: 0 });
}
