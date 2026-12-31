import { DAYS_PER_WEEK, type IsoDate } from "./calendar";
import { deliveredDates, lastDeliveryDay, regularSales, type ReportedDelivery } from "./history";
import { totalUnits, type ProductQuantity } from "./production-run";

export type Leftovers = { deliveryDate: IsoDate; customerId: string; items: ProductQuantity[] | null };

export type LeftoversChange = Omit<Leftovers, "items"> & { before: Leftovers["items"]; after: Leftovers["items"] };

export type CustomerLeftovers = Omit<Leftovers, "deliveryDate"> & { received: ProductQuantity[] };

type LeftoversSummary = {
  left: ProductQuantity[];
  leftUnits: number;
  receivedUnits: number;
  answeredCount: number;
  missingCount: number;
};

export function leftoverDates(history: readonly ReportedDelivery[], productionDate: IsoDate, now: Date): IsoDate[] {
  return deliveredDates(history, lastDeliveryDay(productionDate, now)).slice(0, DAYS_PER_WEEK);
}

export function leftoversByCustomer(history: readonly ReportedDelivery[], deliveryDate: IsoDate): CustomerLeftovers[] {
  const lines = regularSales(history)
    .filter((record) => record.deliveryDate === deliveryDate)
    .flatMap(({ productId, sales }) => sales.map((sale) => ({ ...sale, productId })));
  const customerIds = [...new Set(lines.map(({ customerId }) => customerId))];
  return customerIds.map((customerId) => {
    const ownLines = lines.filter((line) => line.customerId === customerId);
    const items = ownLines.flatMap(({ productId, dispatchedUnits, soldUnits }) =>
      soldUnits === null ? [] : { productId, units: dispatchedUnits - soldUnits },
    );
    return {
      customerId,
      received: ownLines.map(({ productId, dispatchedUnits }) => ({ productId, units: dispatchedUnits })),
      items: items.length < ownLines.length ? null : items,
    };
  });
}

export function deliveryTo(
  history: readonly ReportedDelivery[],
  { deliveryDate, customerId }: Omit<Leftovers, "items">,
): CustomerLeftovers | undefined {
  return leftoversByCustomer(history, deliveryDate).find((delivered) => delivered.customerId === customerId);
}

export function summarizeLeftovers(customers: readonly CustomerLeftovers[]): LeftoversSummary {
  const answered = customers.filter(({ items }) => items !== null);
  const left = answered.flatMap(({ items }) => items ?? []);
  return {
    left,
    leftUnits: totalUnits(left),
    receivedUnits: totalUnits(answered.flatMap(({ received }) => received)),
    answeredCount: answered.length,
    missingCount: customers.length - answered.length,
  };
}

export function customersWithoutAnswer(history: readonly ReportedDelivery[]): string[] {
  const missing = history.flatMap(({ sales }) => sales.filter(({ soldUnits }) => soldUnits === null));
  return [...new Set(missing.map(({ customerId }) => customerId))];
}

export function isSameAnswer(one: Leftovers["items"], other: Leftovers["items"]): boolean {
  if (one === null || other === null) return one === other;
  return (
    one.length === other.length &&
    one.every(({ productId, units }) => other.some((item) => item.productId === productId && item.units === units))
  );
}
