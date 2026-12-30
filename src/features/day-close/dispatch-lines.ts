import { findById, type Catalog, type Customer, type Product } from "@/domain/catalog";
import { orderKey, type Order } from "@/domain/production-run";

export type DispatchLine = { key: string; order: Order; product: Product; customer: Customer; units: number };

export function dispatchLines(
  orders: readonly Order[],
  catalog: Catalog,
  changedUnits: Record<string, number>,
): DispatchLine[] {
  return orders.map((order) => {
    const key = orderKey(order);
    return {
      key,
      order,
      product: findById(catalog.products, order.productId),
      customer: findById(catalog.customers, order.customerId),
      units: order.units === 0 ? 0 : (changedUnits[key] ?? order.units),
    };
  });
}
