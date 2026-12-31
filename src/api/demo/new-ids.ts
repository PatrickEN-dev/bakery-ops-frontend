import type { CatalogChange } from "@/domain/catalog-change";
import type { DemoState } from "./demo-state";

export function withNewIds<Change extends CatalogChange>({ nextItemNumber }: DemoState, change: Change): Change {
  const { customer } = change;
  if (!customer?.after || customer.before) return change;
  return { ...change, customer: { before: null, after: { ...customer.after, id: `customer-${nextItemNumber}` } } };
}
