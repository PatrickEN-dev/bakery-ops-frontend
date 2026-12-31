import type { Product } from "./catalog";
import { lotOf, ovenProgram } from "./oven-program";
import { loadingOrder, routeOf, type Plant, type Route } from "./plant";
import {
  orderKey,
  type CustomerQuantity,
  type Order,
  type ProductionRun,
  type ProductQuantity,
} from "./production-run";

export type DeliveryNote = { customerId: string; lines: (ProductQuantity & { lots: string[] })[] };

export function unitsToShip(order: Order, changedUnits: Readonly<Record<string, number>>): number {
  return order.units === 0 ? 0 : (changedUnits[orderKey(order)] ?? order.units);
}

export function shipment(run: ProductionRun, changedUnits: Readonly<Record<string, number>>): CustomerQuantity[] {
  if (run.stage === "dispatched") return run.dispatched;
  return run.orders.map((order) => ({ ...order, units: unitsToShip(order, changedUnits) }));
}

export function stopsOfRoute<Item extends { customerId: string }>(
  plant: Pick<Plant, "routes" | "pickupAt">,
  route: Route,
  items: readonly Item[],
): Item[] {
  return loadingOrder(
    route,
    items.filter(({ customerId }) => routeOf(plant, customerId).id === route.id),
  );
}

export function deliveryNotes(
  run: Pick<ProductionRun, "productionDate" | "orders">,
  products: readonly Product[],
  plant: Plant,
  route: Route,
  shipped: readonly CustomerQuantity[],
): DeliveryNote[] {
  const { carts } = ovenProgram(run, products, plant);
  const leaving = shipped.filter(({ units }) => units > 0);
  const customerIds = [...new Set(leaving.map(({ customerId }) => customerId))];
  return stopsOfRoute(
    plant,
    route,
    customerIds.map((customerId) => ({
      customerId,
      lines: leaving
        .filter((line) => line.customerId === customerId)
        .map(({ productId, units }) => {
          const own = carts.filter(({ lines }) =>
            lines.some((line) => line.customerId === customerId && line.productId === productId),
          );
          const lots = own.map(({ number }) => lotOf(run.productionDate, number));
          return { productId, units, lots: lots.length > 0 ? lots : [lotOf(run.productionDate)] };
        }),
    })),
  );
}
