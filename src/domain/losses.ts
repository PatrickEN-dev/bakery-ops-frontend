import type { IsoDate } from "./calendar";
import { dispatchedUnits, soldUnits, type DeliveryRecord } from "./history";
import { shareOf } from "./share";

export type LossSummary = {
  productionLossRate: number;
  productionLossCents: number;
  salesLossRate: number;
  salesLossCents: number;
  totalLossCents: number;
};

export type CustomerLoss = { customerId: string; salesLossRate: number; salesLossCents: number };

export type ProductLoss = LossSummary & { productId: string };

export type WorstLossDay = DailyLoss & { timesTheAverage: number };

export type DailyLoss = LossSummary & { deliveryDate: IsoDate };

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

export function worstLossDay(days: readonly DailyLoss[]): WorstLossDay | null {
  const [worst] = days.toSorted((a, b) => b.totalLossCents - a.totalLossCents);
  if (!worst || worst.totalLossCents === 0) return null;
  const totalCents = days.reduce((total, { totalLossCents }) => total + totalLossCents, 0);
  return { ...worst, timesTheAverage: (worst.totalLossCents * days.length) / totalCents };
}
