import { findById, type Catalog } from "@/domain/catalog";
import { batchesFor, totalUnits, type Order } from "@/domain/production-run";
import type { Localization } from "@/i18n/localization";

export type OrderGrouping = "product" | "customer";

export type OrderLine = { order: Order; name: string; label: string; step: number };

export type OrderGroup = {
  id: string;
  grouping: OrderGrouping;
  name: string;
  detail: string;
  units: number;
  originalUnits: number;
  lines: OrderLine[];
};

export function groupOrders(
  grouping: OrderGrouping,
  orders: readonly Order[],
  catalog: Catalog,
  { messages, format }: Localization,
): OrderGroup[] {
  const items = grouping === "product" ? catalog.products : catalog.customers;
  return items.map(({ id }) => {
    const ownOrders = orders.filter((order) => id === (grouping === "product" ? order.productId : order.customerId));
    const units = totalUnits(ownOrders);
    const group = {
      id,
      grouping,
      units,
      originalUnits: ownOrders.reduce((total, { originalUnits }) => total + originalUnits, 0),
      lines: ownOrders.map((order) => {
        const product = findById(catalog.products, order.productId);
        const customer = findById(catalog.customers, order.customerId);
        return {
          order,
          name: grouping === "product" ? customer.shortName : product.name,
          label: messages.nextBake.quantityLabel(product.name, customer.shortName),
          step: product.orderStep,
        };
      }),
    };
    if (grouping === "customer") {
      const kinds = ownOrders.filter((order) => order.units > 0).length;
      return {
        ...group,
        name: findById(catalog.customers, id).shortName,
        detail: messages.nextBake.kindsOfBread(kinds),
      };
    }
    const product = findById(catalog.products, id);
    const batches = batchesFor(product, units);
    return { ...group, name: product.name, detail: messages.batches(batches, format.batches(batches)) };
  });
}
