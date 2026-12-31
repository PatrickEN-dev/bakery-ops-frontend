import type { CatalogChange } from "@/domain/catalog-change";
import type { DemoState } from "./demo-state";

export function withNewIds<Change extends CatalogChange>({ nextItemNumber }: DemoState, change: Change): Change {
  const { customer, suppliers, ingredients } = change;
  const supplierIds = new Map(
    suppliers?.flatMap(({ before, after }, index) =>
      after && !before ? [[after.id, `supplier-${nextItemNumber + index}`] as const] : [],
    ),
  );
  const newSupplierId = (id: string) => supplierIds.get(id) ?? id;
  return {
    ...change,
    customer:
      customer?.after && !customer.before
        ? { before: null, after: { ...customer.after, id: `customer-${nextItemNumber}` } }
        : customer,
    suppliers: suppliers?.map(({ before, after }) => ({
      before,
      after: after && { ...after, id: before ? after.id : newSupplierId(after.id) },
    })),
    ingredients: ingredients?.map(({ before, after }) => ({
      before,
      after: after && { ...after, supplierId: newSupplierId(after.supplierId) },
    })),
  };
}
