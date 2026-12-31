import { addDays, previousProductionDate, type IsoDate } from "./calendar";

export const PAST_SPECIAL_ORDERS = "special-orders";

export type CustomerSale = { customerId: string; dispatchedUnits: number; soldUnits: number };

export type DeliveryRecord = {
  deliveryDate: IsoDate;
  productId: string;
  producedUnits: number;
  unitCostCents: number;
  salePriceCents: number;
  sales: CustomerSale[];
};

export type Period = { lastDate: IsoDate; days: number };

export function lastClosedPeriod(productionDate: IsoDate, days: number): Period {
  return { lastDate: previousProductionDate(productionDate), days };
}

export function periodBefore({ lastDate, days }: Period): Period {
  return { lastDate: addDays(lastDate, -days), days };
}

export function datesIn({ lastDate, days }: Period): IsoDate[] {
  return Array.from({ length: days }, (_, index) => addDays(lastDate, index + 1 - days));
}

export function recordsIn(history: readonly DeliveryRecord[], { lastDate, days }: Period): DeliveryRecord[] {
  const firstDate = addDays(lastDate, 1 - days);
  return history.filter(({ deliveryDate }) => deliveryDate >= firstDate && deliveryDate <= lastDate);
}

export function recordsOfCustomer(history: readonly DeliveryRecord[], customerId: string): DeliveryRecord[] {
  return history.map((record) => ({
    ...record,
    sales: record.sales.filter((sale) => sale.customerId === customerId),
  }));
}

export function hasSales(history: readonly DeliveryRecord[], customerId: string): boolean {
  return history.some(({ sales }) => sales.some((sale) => sale.customerId === customerId));
}

export function regularSales(history: readonly DeliveryRecord[]): DeliveryRecord[] {
  return history
    .map((record) => ({
      ...record,
      sales: record.sales.filter(({ customerId }) => customerId !== PAST_SPECIAL_ORDERS),
    }))
    .filter(({ sales }) => sales.length > 0);
}

export function dispatchedUnits(record: DeliveryRecord): number {
  return record.sales.reduce((total, sale) => total + sale.dispatchedUnits, 0);
}

export function soldUnits(record: DeliveryRecord): number {
  return record.sales.reduce((total, sale) => total + sale.soldUnits, 0);
}
