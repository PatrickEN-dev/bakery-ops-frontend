import { addDays, previousProductionDate, type IsoDate } from "./calendar";

export const PAST_SPECIAL_ORDERS = "special-orders";

export type CustomerSale = { customerId: string; dispatchedUnits: number; soldUnits: number };

type ReportedSale = Omit<CustomerSale, "soldUnits"> & { soldUnits: number | null };

type RecordOf<Sale> = {
  deliveryDate: IsoDate;
  productId: string;
  producedUnits: number;
  unitCostCents: number;
  salePriceCents: number;
  sales: Sale[];
};

export type DeliveryRecord = RecordOf<CustomerSale>;

export type ReportedDelivery = RecordOf<ReportedSale>;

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

export function recordsIn<Sale>(history: readonly RecordOf<Sale>[], { lastDate, days }: Period): RecordOf<Sale>[] {
  const firstDate = addDays(lastDate, 1 - days);
  return history.filter(({ deliveryDate }) => deliveryDate >= firstDate && deliveryDate <= lastDate);
}

export function recordsOfCustomer<Sale extends ReportedSale>(
  history: readonly RecordOf<Sale>[],
  customerId: string,
): RecordOf<Sale>[] {
  return history.map((record) => ({
    ...record,
    sales: record.sales.filter((sale) => sale.customerId === customerId),
  }));
}

export function hasSales(history: readonly ReportedDelivery[], customerId: string): boolean {
  return history.some(({ sales }) => sales.some((sale) => sale.customerId === customerId));
}

export function regularSales<Sale extends ReportedSale>(history: readonly RecordOf<Sale>[]): RecordOf<Sale>[] {
  return history
    .map((record) => ({
      ...record,
      sales: record.sales.filter(({ customerId }) => customerId !== PAST_SPECIAL_ORDERS),
    }))
    .filter(({ sales }) => sales.length > 0);
}

export function answeredSales(history: readonly ReportedDelivery[]): DeliveryRecord[] {
  return history.map((record) => {
    const sales = record.sales.flatMap(({ soldUnits, ...sale }) => (soldUnits === null ? [] : { ...sale, soldUnits }));
    const withoutAnswer = dispatchedUnits(record) - dispatchedUnits({ sales });
    return { ...record, producedUnits: record.producedUnits - withoutAnswer, sales };
  });
}

export function dispatchedUnits(record: Pick<ReportedDelivery, "sales">): number {
  return record.sales.reduce((total, sale) => total + sale.dispatchedUnits, 0);
}

export function soldUnits(record: DeliveryRecord): number {
  return record.sales.reduce((total, sale) => total + sale.soldUnits, 0);
}
