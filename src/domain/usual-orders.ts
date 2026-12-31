import type { IsoDate, WorkDays } from "./calendar";
import { isOfBread, type Customer, type Product } from "./catalog";
import {
  answeredSales,
  dispatchedUnits,
  recordsOfCustomer,
  recordsSinceFirstSale,
  type ReportedDelivery,
} from "./history";
import { averageUnits, lastSalesOnSameWeekday, usualDates } from "./planning";
import { totalUnits, type CustomerQuantity, type Order, type ProductQuantity } from "./production-run";
import { trendBetween, type Trend } from "./sales";

export const UNUSUAL_RATE = 0.15;

type UsualComparison = { usualUnits: number | null; difference: Trend | null };

export type CustomerOrder = UsualComparison & {
  customerId: string;
  quantities: readonly ProductQuantity[];
  units: number;
  isUnusual: boolean;
};

export function compareWithUsual(
  quantities: readonly ProductQuantity[],
  products: readonly Product[],
  history: readonly ReportedDelivery[],
  deliveryDates: readonly IsoDate[],
  workDays: WorkDays,
): UsualComparison {
  const onlyBreads = <Line extends { productId: string }>(lines: readonly Line[]) =>
    lines.filter((line) => isOfBread(line, products));
  const usual = usualUnits(onlyBreads(history), deliveryDates, workDays);
  return { usualUnits: usual, difference: trendBetween(usual ?? 0, totalUnits(onlyBreads(quantities))) };
}

export function usualUnits(
  history: readonly ReportedDelivery[],
  deliveryDates: readonly IsoDate[],
  workDays: WorkDays,
): number | null {
  let units = 0;
  for (const deliveryDate of deliveryDates) {
    const dates = usualDates(history, deliveryDate, workDays);
    if (dates.length === 0) return null;
    units += averageUnits(
      dates.map((date) =>
        history
          .filter((record) => record.deliveryDate === date)
          .reduce((total, record) => total + dispatchedUnits(record), 0),
      ),
    );
  }
  return units;
}

export function usualSale(
  history: readonly ReportedDelivery[],
  lines: readonly Pick<CustomerQuantity, "customerId" | "productId">[],
  deliveryDates: readonly IsoDate[],
  workDays: WorkDays,
): number | null {
  const answered = answeredSales(history);
  const averages = lines.flatMap(({ customerId, productId }) => {
    const ownRecords = recordsOfCustomer(answered, customerId).filter(({ sales }) => sales.length > 0);
    return deliveryDates
      .map((deliveryDate) => lastSalesOnSameWeekday(ownRecords, productId, deliveryDate, workDays))
      .filter((sales) => sales.length > 0)
      .map(averageUnits);
  });
  return averages.length > 0 ? averages.reduce((total, units) => total + units, 0) : null;
}

export function ordersByCustomer(
  orders: readonly Order[],
  { customers, products }: { customers: readonly Customer[]; products: readonly Product[] },
  history: readonly ReportedDelivery[],
  deliveryDates: readonly IsoDate[],
  workDays: WorkDays,
): CustomerOrder[] {
  return customers.map(({ id: customerId }) => {
    const quantities = orders.filter((order) => order.customerId === customerId);
    const ownHistory = recordsSinceFirstSale(history, customerId);
    const comparison = compareWithUsual(quantities, products, ownHistory, deliveryDates, workDays);
    const { difference } = comparison;
    const wasAgreedAhead = quantities.some(({ replacedUnits }) => replacedUnits !== undefined);
    return {
      ...comparison,
      customerId,
      quantities,
      units: totalUnits(quantities),
      isUnusual: !wasAgreedAhead && difference !== null && Math.abs(difference.rate) >= UNUSUAL_RATE,
    };
  });
}
