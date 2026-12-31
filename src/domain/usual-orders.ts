import type { IsoDate } from "./calendar";
import { isOfBread, type Customer, type Product } from "./catalog";
import { dispatchedUnits, recordsOfCustomer, type DeliveryRecord } from "./history";
import { averageUnits, lastSalesOnSameWeekday, usualDates } from "./planning";
import { totalUnits, type CustomerQuantity, type Order, type ProductQuantity } from "./production-run";
import { trendBetween, type Trend } from "./sales";

const UNUSUAL_RATE = 0.15;

export type CustomerOrder = {
  customerId: string;
  quantities: readonly ProductQuantity[];
  units: number;
  usualUnits: number | null;
  difference: Trend | null;
  isUnusual: boolean;
};

export function usualUnits(history: readonly DeliveryRecord[], deliveryDates: readonly IsoDate[]): number | null {
  let units = 0;
  for (const deliveryDate of deliveryDates) {
    const dates = usualDates(history, deliveryDate);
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
  history: readonly DeliveryRecord[],
  lines: readonly Pick<CustomerQuantity, "customerId" | "productId">[],
  deliveryDates: readonly IsoDate[],
): number | null {
  const averages = lines.flatMap(({ customerId, productId }) => {
    const ownRecords = recordsOfCustomer(history, customerId).filter(({ sales }) => sales.length > 0);
    return deliveryDates
      .map((deliveryDate) => lastSalesOnSameWeekday(ownRecords, productId, deliveryDate))
      .filter((sales) => sales.length > 0)
      .map(averageUnits);
  });
  return averages.length > 0 ? averages.reduce((total, units) => total + units, 0) : null;
}

export function ordersByCustomer(
  orders: readonly Order[],
  { customers, products }: { customers: readonly Customer[]; products: readonly Product[] },
  history: readonly DeliveryRecord[],
  deliveryDates: readonly IsoDate[],
): CustomerOrder[] {
  return customers.map(({ id: customerId }) => {
    const quantities = orders.filter((order) => order.customerId === customerId);
    const units = totalUnits(quantities);
    const breads = totalUnits(quantities.filter((quantity) => isOfBread(quantity, products)));
    const usual = usualUnits(recordsOfCustomer(history, customerId), deliveryDates);
    const difference = trendBetween(usual ?? 0, breads);
    return {
      customerId,
      quantities,
      units,
      usualUnits: usual,
      difference,
      isUnusual: difference !== null && Math.abs(difference.rate) >= UNUSUAL_RATE,
    };
  });
}
