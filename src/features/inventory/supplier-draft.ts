import type { PanelEntries } from "@/components/side-panel/panel-draft";
import type { Ingredient, Supplier } from "@/domain/catalog";

export const NEW_SUPPLIER = "new";

export const supplierFields = {
  id: "supplier",
  name: (supplierId: string) => `supplier-name/${supplierId}`,
  days: (supplierId: string) => `lead-days/${supplierId}`,
} as const;

export type SupplierDraft = { supplier: Supplier; saved: Supplier | null };

export function supplierIn(
  { changes, texts }: PanelEntries,
  ingredient: Ingredient,
  suppliers: readonly Supplier[],
): SupplierDraft {
  const id = texts[supplierFields.id] ?? ingredient.supplierId;
  const saved = suppliers.find((supplier) => supplier.id === id) ?? null;
  const name = texts[supplierFields.name(id)] ?? saved?.name ?? "";
  return { supplier: { id, name, leadDays: changes[supplierFields.days(id)] ?? saved?.leadDays ?? 0 }, saved };
}
