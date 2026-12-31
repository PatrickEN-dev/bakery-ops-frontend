import { addDays, bakeryDateOf, previousProductionDate, type IsoDate } from "./calendar";

export const PAST_SPECIAL_ORDERS = "special-orders";

export type CustomerSale = {
  customerId: string;
  dispatchedUnits: number;
  soldUnits: number;
  defectiveUnits?: number;
};

type ReportedSale = Omit<CustomerSale, "soldUnits"> & { soldUnits: number | null; defectiveUnits?: number };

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

export function lastClosedPeriod(history: readonly ReportedDelivery[], productionDate: IsoDate, days: number): Period {
  const [lastDate = previousProductionDate(productionDate)] = deliveredDates(
    regularSales(history).filter(hasAnswer),
    productionDate,
  );
  return { lastDate, days };
}

export function deliveredDates(history: readonly ReportedDelivery[], lastDate: IsoDate): IsoDate[] {
  const dates = new Set(history.map(({ deliveryDate }) => deliveryDate));
  return [...dates]
    .filter((date) => date <= lastDate)
    .toSorted()
    .toReversed();
}

export function lastDeliveryDay(productionDate: IsoDate, now: Date): IsoDate {
  const today = bakeryDateOf(now);
  return today < productionDate ? today : productionDate;
}

export function saleOf(
  history: readonly ReportedDelivery[],
  { deliveryDate, customerId, productId }: { deliveryDate: IsoDate; customerId: string; productId: string },
): ReportedSale | undefined {
  return history
    .find((record) => record.deliveryDate === deliveryDate && record.productId === productId)
    ?.sales.find((sale) => sale.customerId === customerId);
}

export function hasAnswer({ sales }: Pick<ReportedDelivery, "sales">): boolean {
  return sales.some(({ soldUnits }) => soldUnits !== null);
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

export function recordsSinceFirstSale(history: readonly ReportedDelivery[], customerId: string): ReportedDelivery[] {
  const own = recordsOfCustomer(history, customerId);
  const [firstDate] = own
    .filter(({ sales }) => sales.length > 0)
    .map(({ deliveryDate }) => deliveryDate)
    .toSorted();
  return firstDate === undefined ? [] : own.filter(({ deliveryDate }) => deliveryDate >= firstDate);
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

export function comparableSales(history: readonly ReportedDelivery[], period: Period): DeliveryRecord[] {
  return answeredSales(alsoWithoutAnswer(history, period, -period.days));
}

export function pairedSales(history: readonly ReportedDelivery[], period: Period): DeliveryRecord[] {
  const comparable = alsoWithoutAnswer(history, period, -period.days);
  return answeredSales(alsoWithoutAnswer(comparable, periodBefore(period), period.days));
}

function alsoWithoutAnswer(history: readonly ReportedDelivery[], period: Period, daysAway: number): ReportedDelivery[] {
  const keyOf = (date: IsoDate, customerId: string) => `${date}/${customerId}`;
  const withoutComparison = new Set(
    recordsIn(history, period).flatMap(({ deliveryDate, sales }) =>
      sales
        .filter(({ soldUnits }) => soldUnits === null)
        .map(({ customerId }) => keyOf(addDays(deliveryDate, daysAway), customerId)),
    ),
  );
  return history.map((record) => ({
    ...record,
    sales: record.sales.map((sale) =>
      withoutComparison.has(keyOf(record.deliveryDate, sale.customerId)) ? { ...sale, soldUnits: null } : sale,
    ),
  }));
}

export function dispatchedUnits(record: Pick<ReportedDelivery, "sales">): number {
  return record.sales.reduce((total, sale) => total + sale.dispatchedUnits, 0);
}

export function soldUnits(record: DeliveryRecord): number {
  return record.sales.reduce((total, sale) => total + sale.soldUnits, 0);
}
