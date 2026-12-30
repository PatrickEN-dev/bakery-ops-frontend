import type { IsoDate } from "./calendar";
import type { Customer } from "./catalog";
import { dispatchedUnits, recordsOfCustomer, type DeliveryRecord } from "./history";
import { averageUnits, usualDates } from "./planning";
import { totalUnits, type Order, type ProductQuantity } from "./production-run";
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

export function ordersByCustomer(
  orders: readonly Order[],
  customers: readonly Customer[],
  history: readonly DeliveryRecord[],
  deliveryDates: readonly IsoDate[],
): CustomerOrder[] {
  return customers.map(({ id: customerId }) => {
    const quantities = orders.filter((order) => order.customerId === customerId);
    const units = totalUnits(quantities);
    const usual = usualUnits(recordsOfCustomer(history, customerId), deliveryDates);
    const difference = trendBetween(usual ?? 0, units);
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
