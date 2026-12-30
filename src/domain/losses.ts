import type { IsoDate } from "./calendar";
import { dispatchedUnits, soldUnits, type DeliveryRecord } from "./history";
import { trendBetween, type Trend } from "./sales";
import { shareOf } from "./share";

const EXTRAORDINARY_TIMES = 2;
const EVEN_DAYS_TIMES = 1.25;

export type LossSummary = {
  productionLossRate: number;
  productionLossCents: number;
  salesLossRate: number;
  salesLossCents: number;
  totalLossCents: number;
};

export type CustomerLoss = { customerId: string; salesLossRate: number; salesLossCents: number };

export type ProductLoss = LossSummary & { productId: string };

export type DailyLoss = LossSummary & { deliveryDate: IsoDate };

export type DecisiveDay = { deliveryDate: IsoDate; trendWithout: Trend };

export type LossChange = { trend: Trend; decisiveDay: DecisiveDay | null };

export function summarizeLosses(records: readonly DeliveryRecord[]): LossSummary {
  let produced = 0;
  let dispatched = 0;
  let sold = 0;
  let productionLossCents = 0;
  let salesLossCents = 0;
  for (const record of records) {
    const recordDispatched = dispatchedUnits(record);
    const recordSold = soldUnits(record);
    produced += record.producedUnits;
    dispatched += recordDispatched;
    sold += recordSold;
    productionLossCents += (record.producedUnits - recordDispatched) * record.unitCostCents;
    salesLossCents += (recordDispatched - recordSold) * record.unitCostCents;
  }
  productionLossCents = Math.round(productionLossCents);
  salesLossCents = Math.round(salesLossCents);
  return {
    productionLossRate: shareOf(produced - dispatched, produced),
    productionLossCents,
    salesLossRate: shareOf(dispatched - sold, dispatched),
    salesLossCents,
    totalLossCents: productionLossCents + salesLossCents,
  };
}

export function customerLoss(records: readonly DeliveryRecord[], customerId: string): CustomerLoss {
  const ownRecords = records.map((record) => ({
    ...record,
    sales: record.sales.filter((sale) => sale.customerId === customerId),
  }));
  const { salesLossRate, salesLossCents } = summarizeLosses(ownRecords);
  return { customerId, salesLossRate, salesLossCents };
}

export function lossesByDay(records: readonly DeliveryRecord[]): DailyLoss[] {
  const deliveryDates = [...new Set(records.map(({ deliveryDate }) => deliveryDate))].toSorted();
  return deliveryDates.map((deliveryDate) => ({
    deliveryDate,
    ...summarizeLosses(records.filter((record) => record.deliveryDate === deliveryDate)),
  }));
}

export function lossesByProduct(records: readonly DeliveryRecord[]): ProductLoss[] {
  const productIds = [...new Set(records.map(({ productId }) => productId))];
  return productIds
    .map((productId) => ({
      productId,
      ...summarizeLosses(records.filter((record) => record.productId === productId)),
    }))
    .toSorted((a, b) => b.totalLossCents - a.totalLossCents);
}

export function worstLossDay(days: readonly DailyLoss[]): DailyLoss | null {
  const [worst] = days.toSorted((a, b) => b.totalLossCents - a.totalLossCents);
  return worst && worst.totalLossCents > 0 ? worst : null;
}

export function averageDailyLossCents(days: readonly DailyLoss[]): number {
  return shareOf(totalLossOf(days), days.length);
}

export function haveEvenLosses(days: readonly DailyLoss[]): boolean {
  const losses = days.map(({ totalLossCents }) => totalLossCents);
  return Math.max(...losses) <= Math.min(...losses) * EVEN_DAYS_TIMES;
}

export function lossChange(days: readonly DailyLoss[], daysBefore: readonly DailyLoss[]): LossChange | null {
  const trend = trendBetween(totalLossOf(daysBefore), totalLossOf(days));
  if (!trend) return null;
  return { trend, decisiveDay: trend.direction === "level" ? null : decisiveDayOf(trend, days, daysBefore) };
}

function decisiveDayOf(trend: Trend, days: readonly DailyLoss[], daysBefore: readonly DailyLoss[]): DecisiveDay | null {
  const rose = trend.direction === "up";
  const extraordinary = extraordinaryDayOf(rose ? days : daysBefore);
  if (!extraordinary) return null;
  const { deliveryDate, excessCents } = extraordinary;
  const trendWithout = trendBetween(
    totalLossOf(daysBefore) - (rose ? 0 : excessCents),
    totalLossOf(days) - (rose ? excessCents : 0),
  );
  if (!trendWithout) return null;
  const remainingRate = rose ? trendWithout.rate : -trendWithout.rate;
  return remainingRate < Math.abs(trend.rate) / 2 ? { deliveryDate, trendWithout } : null;
}

function extraordinaryDayOf(days: readonly DailyLoss[]): { deliveryDate: IsoDate; excessCents: number } | null {
  const worst = worstLossDay(days);
  if (!worst) return null;
  const ordinaryCents = averageDailyLossCents(days.filter((day) => day !== worst));
  if (ordinaryCents === 0 || worst.totalLossCents < ordinaryCents * EXTRAORDINARY_TIMES) return null;
  return { deliveryDate: worst.deliveryDate, excessCents: worst.totalLossCents - ordinaryCents };
}

function totalLossOf(days: readonly DailyLoss[]): number {
  return days.reduce((total, { totalLossCents }) => total + totalLossCents, 0);
}
