import { findById, type Catalog, type Product } from "@/domain/catalog";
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
  localization: Localization,
): OrderGroup[] {
  const items = grouping === "product" ? catalog.products : catalog.customers;
  return items.map(({ id }) => {
    const ownOrders = orders.filter((order) => id === (grouping === "product" ? order.productId : order.customerId));
    return {
      id,
      grouping,
      name: grouping === "product" ? findById(catalog.products, id).name : findById(catalog.customers, id).shortName,
      detail: describeOrders({ id, grouping }, ownOrders, catalog.products, localization),
      units: totalUnits(ownOrders),
      originalUnits: ownOrders.reduce((total, { originalUnits }) => total + originalUnits, 0),
      lines: ownOrders.map((order) => {
        const product = findById(catalog.products, order.productId);
        const customer = findById(catalog.customers, order.customerId);
        return {
          order,
          name: grouping === "product" ? customer.shortName : product.name,
          label: localization.messages.nextBake.quantityLabel(product.name, customer.shortName),
          step: product.orderStep,
        };
      }),
    };
  });
}

export function describeOrders(
  { id, grouping }: Pick<OrderGroup, "id" | "grouping">,
  orders: readonly Order[],
  products: readonly Product[],
  { messages, format }: Localization,
): string {
  if (grouping === "customer") return messages.nextBake.kindsOfBread(orders.filter(({ units }) => units > 0).length);
  const batches = batchesFor(findById(products, id), totalUnits(orders));
  return messages.batches(batches, format.batches(batches));
}
