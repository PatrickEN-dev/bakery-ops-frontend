import type { IsoDate, WorkDays } from "./calendar";
import { findById, type Catalog } from "./catalog";
import { dispatchedUnits, PAST_SPECIAL_ORDERS, recordsOfCustomer, type ReportedDelivery } from "./history";
import { USUAL_LEFT_OVER_DESTINATION, type LossDestination, type PastLoss } from "./night-floor";
import {
  totalUnits,
  unitsOf,
  type CustomerQuantity,
  type NightDates,
  type ProducedQuantity,
  type RecordedLoss,
} from "./production-run";
import { itemsReplacing, type SpecialOrder } from "./special-order";
import { usualUnits } from "./usual-orders";

type ClosedNight = {
  run: Pick<NightDates, "deliveryDates"> & {
    produced: readonly ProducedQuantity[];
    losses?: readonly RecordedLoss[];
    dispatched: readonly CustomerQuantity[];
    leftOverDestination?: LossDestination;
  };
  workDays: WorkDays;
  specialOrders: readonly SpecialOrder[];
  history: readonly ReportedDelivery[];
  catalog: Pick<Catalog, "products" | "customers">;
};

export type DeliveriesOfNight = {
  deliveryDates: readonly IsoDate[];
  workDays: WorkDays;
  specialOrders: readonly SpecialOrder[];
  history: readonly ReportedDelivery[];
};

type ClosedFacts = { deliveries: ReportedDelivery[]; losses: PastLoss[] };

export function closeNight({ run, workDays, specialOrders, history, catalog }: ClosedNight): ClosedFacts {
  const { deliveryDates, leftOverDestination = USUAL_LEFT_OVER_DESTINATION } = run;
  const night = { deliveryDates, workDays, specialOrders, history };
  const ofEachProduct = run.produced.map(({ productId, units, unitCostCents }): ClosedFacts => {
    const lines = run.dispatched.filter((line) => line.productId === productId);
    const received = catalog.customers.map(({ id: customerId }) => {
      const ofTheNight = totalUnits(lines.filter((line) => line.customerId === customerId));
      const line = { customerId, productId, units: ofTheNight };
      return { customerId, unitsByDate: unitsOfEachDelivery(line, night) };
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
    const lost: Pick<PastLoss, "cause" | "destination" | "units">[] = [
      ...(run.losses ?? []).filter((loss) => loss.productId === productId),
      { cause: "left-over", destination: leftOverDestination, units: units - totalUnits(lines) },
    ];
    const losses = lost.flatMap(({ cause, destination, units: lostUnits }) =>
      splitUnits(lostUnits, shippedByDate).flatMap((share, index): PastLoss[] => {
        const deliveryDate = deliveryDates[index];
        if (!deliveryDate || share === 0) return [];
        return [{ deliveryDate, productId, cause, destination, units: share, lossCents: share * unitCostCents }];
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

export function unitsOfEachDelivery(
  { customerId, productId, units }: CustomerQuantity,
  { deliveryDates, workDays, specialOrders, history }: DeliveriesOfNight,
): number[] {
  const booked = specialOrders.find(({ id }) => id === customerId);
  if (booked) return deliveryDates.map((date) => (date === booked.deliveryDate ? units : 0));
  const ofTheProduct = history.filter((record) => record.productId === productId);
  const received = recordsOfCustomer(ofTheProduct, customerId);
  const recorded = deliveryDates.map((date) =>
    received.reduce((sum, record) => (record.deliveryDate === date ? sum + dispatchedUnits(record) : sum), 0),
  );
  if (recorded.some((unitsOfTheDay) => unitsOfTheDay > 0)) return splitUnits(units, recorded);
  const orderedAhead = deliveryDates.map((date) => {
    const items = itemsReplacing(customerId, date, specialOrders);
    return items && unitsOf(items, productId);
  });
  const ahead = orderedAhead.map((own) => own ?? 0);
  if (orderedAhead.every((own) => own !== null)) return splitUnits(units, ahead);
  const usual = deliveryDates.map((date, index) =>
    orderedAhead[index] === null ? (usualUnits(received, [date], workDays) ?? 0) : 0,
  );
  const hasUsual = usual.some((unitsOfTheDay) => unitsOfTheDay > 0);
  const unitsAhead = Math.min(units, sumOf(ahead));
  const rest = splitUnits(units - unitsAhead, hasUsual ? usual : orderedAhead.map((own) => (own === null ? 1 : 0)));
  return splitUnits(unitsAhead, ahead).map((own, index) => own + (rest[index] ?? 0));
}

function splitUnits(units: number, weights: readonly number[]): number[] {
  const shares = weights.some((weight) => weight > 0) ? weights : weights.map(() => 1);
  const sumOfFirst = (count: number) => sumOf(shares.slice(0, count));
  const unitsOfFirst = (count: number) => Math.round((units * sumOfFirst(count)) / sumOfFirst(shares.length));
  return shares.map((_, index) => unitsOfFirst(index + 1) - unitsOfFirst(index));
}

function sumOf(numbers: readonly number[]): number {
  return numbers.reduce((sum, one) => sum + one, 0);
}
