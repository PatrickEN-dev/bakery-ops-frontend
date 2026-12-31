import { coveredDeliveries, type IsoDate } from "./calendar";
import { findById, type Catalog } from "./catalog";
import { dispatchedUnits, PAST_SPECIAL_ORDERS, recordsOfCustomer, type ReportedDelivery } from "./history";
import { totalUnits, type CustomerQuantity, type ProducedQuantity } from "./production-run";
import type { SpecialOrder } from "./special-order";
import { usualUnits } from "./usual-orders";

type ClosedNight = {
  run: { productionDate: IsoDate; produced: readonly ProducedQuantity[]; dispatched: readonly CustomerQuantity[] };
  specialOrders: readonly SpecialOrder[];
  history: readonly ReportedDelivery[];
  catalog: Pick<Catalog, "products" | "customers">;
};

export function deliveriesOfNight({ run, specialOrders, history, catalog }: ClosedNight): ReportedDelivery[] {
  const deliveryDates = coveredDeliveries(run.productionDate);
  return run.produced.flatMap(({ productId, units, unitCostCents }) => {
    const lines = run.dispatched.filter((line) => line.productId === productId);
    const ownHistory = history.filter((record) => record.productId === productId);
    const received = catalog.customers.map(({ id: customerId }) => {
      const usual = recordsOfCustomer(ownHistory, customerId);
      const unitsByDate = splitUnits(
        totalUnits(lines.filter((line) => line.customerId === customerId)),
        deliveryDates.map((date) => usualUnits(usual, [date]) ?? 0),
      );
      return { customerId, unitsByDate };
    });
    const salesByDate = deliveryDates.map((date, index) => {
      const regular = received.map(({ customerId, unitsByDate }) => ({
        customerId,
        dispatchedUnits: unitsByDate[index] ?? 0,
        soldUnits: null,
      }));
      const booked = specialOrders.filter(({ deliveryDate }) => deliveryDate === date).map(({ id }) => id);
      const bookedUnits = totalUnits(lines.filter(({ customerId }) => booked.includes(customerId)));
      return [
        ...regular,
        { customerId: PAST_SPECIAL_ORDERS, dispatchedUnits: bookedUnits, soldUnits: bookedUnits },
      ].filter((sale) => sale.dispatchedUnits > 0);
    });
    const shippedByDate = salesByDate.map((sales) => dispatchedUnits({ sales }));
    const keptByDate = splitUnits(units - totalUnits(lines), shippedByDate);
    return deliveryDates
      .map((deliveryDate, index) => ({
        deliveryDate,
        productId,
        producedUnits: (shippedByDate[index] ?? 0) + (keptByDate[index] ?? 0),
        unitCostCents,
        salePriceCents: findById(catalog.products, productId).salePriceCents,
        sales: salesByDate[index] ?? [],
      }))
      .filter(({ producedUnits }) => producedUnits > 0);
  });
}

function splitUnits(units: number, weights: readonly number[]): number[] {
  const shares = weights.some((weight) => weight > 0) ? weights : weights.map(() => 1);
  const sumOfFirst = (count: number) => shares.slice(0, count).reduce((sum, share) => sum + share, 0);
  const unitsOfFirst = (count: number) => Math.round((units * sumOfFirst(count)) / sumOfFirst(shares.length));
  return shares.map((_, index) => unitsOfFirst(index + 1) - unitsOfFirst(index));
}
