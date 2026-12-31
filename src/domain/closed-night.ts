import { coveredDeliveries, type IsoDate } from "./calendar";
import { findById, type Catalog } from "./catalog";
import { dispatchedUnits, PAST_SPECIAL_ORDERS, recordsOfCustomer, type ReportedDelivery } from "./history";
import type { PastLoss } from "./night-floor";
import { totalUnits, unitsOf, type CustomerQuantity, type ProducedQuantity, type RecordedLoss } from "./production-run";
import { itemsReplacing, type SpecialOrder } from "./special-order";
import { usualUnits } from "./usual-orders";

type ClosedNight = {
  run: {
    productionDate: IsoDate;
    produced: readonly ProducedQuantity[];
    losses?: readonly RecordedLoss[];
    dispatched: readonly CustomerQuantity[];
  };
  specialOrders: readonly SpecialOrder[];
  history: readonly ReportedDelivery[];
  catalog: Pick<Catalog, "products" | "customers">;
};

type ClosedFacts = { deliveries: ReportedDelivery[]; losses: PastLoss[] };

export function closeNight({ run, specialOrders, history, catalog }: ClosedNight): ClosedFacts {
  const deliveryDates = coveredDeliveries(run.productionDate);
  const ofEachProduct = run.produced.map(({ productId, units, unitCostCents }): ClosedFacts => {
    const lines = run.dispatched.filter((line) => line.productId === productId);
    const ownHistory = history.filter((record) => record.productId === productId);
    const received = catalog.customers.map(({ id: customerId }) => {
      const usual = recordsOfCustomer(ownHistory, customerId);
      const unitsByDate = splitUnits(
        totalUnits(lines.filter((line) => line.customerId === customerId)),
        deliveryDates.map((date) => {
          const orderedAhead = itemsReplacing(customerId, date, specialOrders);
          return orderedAhead ? unitsOf(orderedAhead, productId) : (usualUnits(usual, [date]) ?? 0);
        }),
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
    const lost: Pick<PastLoss, "cause" | "units">[] = [
      ...(run.losses ?? []).filter((loss) => loss.productId === productId),
      { cause: "left-over", units: units - totalUnits(lines) },
    ];
    const losses = lost.flatMap(({ cause, units: lostUnits }) =>
      splitUnits(lostUnits, shippedByDate).flatMap((share, index): PastLoss[] => {
        const deliveryDate = deliveryDates[index];
        if (!deliveryDate || share === 0) return [];
        return [{ deliveryDate, productId, cause, units: share, lossCents: share * unitCostCents }];
      }),
    );
    const deliveries = deliveryDates
      .map((deliveryDate, index) => ({
        deliveryDate,
        productId,
        producedUnits:
          (shippedByDate[index] ?? 0) + totalUnits(losses.filter((loss) => loss.deliveryDate === deliveryDate)),
        unitCostCents,
        salePriceCents: findById(catalog.products, productId).salePriceCents,
        sales: salesByDate[index] ?? [],
      }))
      .filter(({ producedUnits }) => producedUnits > 0);
    return { deliveries, losses };
  });
  return {
    deliveries: ofEachProduct.flatMap(({ deliveries }) => deliveries),
    losses: ofEachProduct.flatMap(({ losses }) => losses),
  };
}

function splitUnits(units: number, weights: readonly number[]): number[] {
  const shares = weights.some((weight) => weight > 0) ? weights : weights.map(() => 1);
  const sumOfFirst = (count: number) => shares.slice(0, count).reduce((sum, share) => sum + share, 0);
  const unitsOfFirst = (count: number) => Math.round((units * sumOfFirst(count)) / sumOfFirst(shares.length));
  return shares.map((_, index) => unitsOfFirst(index + 1) - unitsOfFirst(index));
}
