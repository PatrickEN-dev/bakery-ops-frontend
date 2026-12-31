import { findById, type Catalog, type Customer, type Product } from "@/domain/catalog";
import { unitsToShip } from "@/domain/delivery-note";
import { orderKey, type Order } from "@/domain/production-run";

export type DispatchLine = { key: string; order: Order; product: Product; customer: Customer; units: number };

export function dispatchLines(
  orders: readonly Order[],
  catalog: Catalog,
  changedUnits: Record<string, number>,
): DispatchLine[] {
  return orders.map((order) => ({
    key: orderKey(order),
    order,
    product: findById(catalog.products, order.productId),
    customer: findById(catalog.customers, order.customerId),
    units: unitsToShip(order, changedUnits),
  }));
}
