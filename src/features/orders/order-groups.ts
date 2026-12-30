import { findById, type Catalog, type Product } from "@/domain/catalog";
import {
  batchesFor,
  orderKey,
  totalUnits,
  type Order,
  type ProductionRun,
  type ProductQuantity,
} from "@/domain/production-run";
import type { Localization } from "@/i18n/localization";

export type OrderGrouping = "product" | "customer";

export type OrderLine = { order: Order; name: string; label: string; step: number };

export type DescribeUsualSale = (orders: readonly Order[]) => string | undefined;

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
      name: grouping === "product" ? findById(catalog.products, id).name : findById(catalog.customers, id).name,
      detail: describeOrders({ id, grouping }, ownOrders, catalog.products, localization),
      units: totalUnits(ownOrders),
      originalUnits: ownOrders.reduce((total, { originalUnits }) => total + originalUnits, 0),
      lines: ownOrders.map((order) => {
        const product = findById(catalog.products, order.productId);
        const customer = findById(catalog.customers, order.customerId);
        return {
          order,
          name: grouping === "product" ? customer.shortName : product.name,
          label: localization.messages.orders.quantityLabel(product.name, customer.shortName),
          step: product.orderStep,
        };
      }),
    };
  });
}

export function originalQuantities({ lines }: Pick<OrderGroup, "lines">): ProductQuantity[] {
  return lines.map(({ order: { productId, originalUnits } }) => ({ productId, units: originalUnits }));
}

export function shippedLines(
  run: ProductionRun,
  { lines }: Pick<OrderGroup, "lines">,
): (OrderLine & { shippedUnits: number })[] | null {
  if (run.stage !== "dispatched") return null;
  const shipped = new Map(run.dispatched.map((line) => [orderKey(line), line.units]));
  return lines.map((line) => ({ ...line, shippedUnits: shipped.get(orderKey(line.order)) ?? 0 }));
}

export function describeShippedChange(
  { messages, format }: Localization,
  run: ProductionRun,
  group: Pick<OrderGroup, "lines" | "units">,
): string | null {
  const lines = shippedLines(run, group);
  if (!lines || lines.every(({ order, shippedUnits }) => shippedUnits === order.units)) return null;
  const units = lines.reduce((total, { shippedUnits }) => total + shippedUnits, 0);
  return units === group.units
    ? messages.orders.shippedOtherwise
    : messages.orders.unitsShipped(units, format.units(units));
}

export function describeOrders(
  { id, grouping }: Pick<OrderGroup, "id" | "grouping">,
  orders: readonly Order[],
  products: readonly Product[],
  { messages, format }: Localization,
): string {
  if (grouping === "customer") return messages.orders.productCount(orders.filter(({ units }) => units > 0).length);
  const batches = batchesFor(findById(products, id), totalUnits(orders));
  return messages.batches(batches, format.batches(batches));
}
