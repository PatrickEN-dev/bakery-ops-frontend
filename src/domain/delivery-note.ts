import type { IsoDate } from "./calendar";
import type { Product } from "./catalog";
import { unitsOfEachDelivery, type DeliveriesOfNight } from "./closed-night";
import { isLostWhole, type BreadLoss } from "./night-floor";
import { lotOf, ovenProgram, type Cart } from "./oven-program";
import { loadingOrder, PICKUP, routeOf, routesOfTheNight, type Plant, type Route } from "./plant";
import {
  orderKey,
  totalUnits,
  type CustomerQuantity,
  type Order,
  type ProductionRun,
  type ProductQuantity,
} from "./production-run";

type LotOfLine = { lot: string; units: number };

export type DeliveryNote = { customerId: string; lines: (ProductQuantity & { lots: LotOfLine[] })[] };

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

export function routesWithStops(
  plant: Pick<Plant, "routes" | "pickupAt">,
  shipped: readonly CustomerQuantity[],
): Route[] {
  const leaving = shipped.filter(({ units }) => units > 0);
  return routesOfTheNight(plant).filter(
    (route) => route.id !== PICKUP && stopsOfRoute(plant, route, leaving).length > 0,
  );
}

export function deliveryNotes(
  run: Pick<ProductionRun, "productionDate" | "deliveryDates" | "orders">,
  products: readonly Product[],
  plant: Plant,
  route: Route,
  shipped: readonly CustomerQuantity[],
  losses: readonly BreadLoss[],
): DeliveryNote[] {
  const carts = ovenProgram(run, products, plant).carts.toSorted(
    (a, b) => Number(a.isForNextDelivery) - Number(b.isForNextDelivery),
  );
  const leaving = shipped.filter(({ units }) => units > 0);
  const customerIds = [...new Set(leaving.map(({ customerId }) => customerId))];
  return stopsOfRoute(
    plant,
    route,
    customerIds.map((customerId) => ({
      customerId,
      lines: leaving
        .filter((line) => line.customerId === customerId)
        .map((line) => {
          const baked = carts.filter(({ productId }) => productId === line.productId);
          const lots = cartsOfLine(line, baked, losses).map(({ number, lines }) => ({
            lot: lotOf(run.productionDate, number),
            units: totalUnits(lines.filter(({ customerId: receiver }) => receiver === customerId)),
          }));
          return {
            productId: line.productId,
            units: line.units,
            lots: baked.length > 0 ? lots : [{ lot: lotOf(run.productionDate), units: line.units }],
          };
        }),
    })),
  );
}

export function notesOfDelivery(
  notes: readonly DeliveryNote[],
  deliveryDate: IsoDate,
  night: DeliveriesOfNight,
): DeliveryNote[] {
  const position = night.deliveryDates.indexOf(deliveryDate);
  return notes
    .map(({ customerId, lines }) => ({
      customerId,
      lines: lines
        .map(({ productId, units, lots }) => {
          const ofEachDay = unitsOfEachDelivery({ customerId, productId, units }, night);
          const before = ofEachDay.slice(0, position).reduce((sum, own) => sum + own, 0);
          const own = ofEachDay[position] ?? 0;
          return { productId, units: own, lots: lotsOfPart(lots, { from: before, to: before + own, units }) };
        })
        .filter(({ units }) => units > 0),
    }))
    .filter(({ lines }) => lines.length > 0);
}

function lotsOfPart(
  lots: readonly LotOfLine[],
  { from, to, units: ofTheLine }: { from: number; to: number; units: number },
): LotOfLine[] {
  const total = lots.reduce((sum, { units }) => sum + units, 0);
  if (lots.some(({ units }) => units === 0)) return [...lots];
  return lots.filter(({ units }, index) => {
    const before = lots.slice(0, index).reduce((sum, earlier) => sum + earlier.units, 0);
    return before * ofTheLine < to * total && (before + units) * ofTheLine > from * total;
  });
}

export function cartsOfLine(
  { customerId, units }: CustomerQuantity,
  baked: readonly Cart[],
  losses: readonly BreadLoss[],
): Cart[] {
  const ofTheCustomer = (line: CustomerQuantity) => line.customerId === customerId;
  const good = baked.filter((cart) => !isLostWhole(losses, cart));
  const own = good.filter(({ lines }) => lines.some(ofTheCustomer));
  const placed = totalUnits(own.flatMap(({ lines }) => lines.filter(ofTheCustomer)));
  const hasLostOne = baked.some((cart) => !good.includes(cart) && cart.lines.some(ofTheCustomer));
  return hasLostOne && placed < units ? good : own;
}
