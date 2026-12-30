import { addDays, previousProductionDate, type IsoDate } from "./calendar";
import { dispatchedUnits, soldUnits, type DeliveryRecord } from "./history";
import { shareOf } from "./share";

const LOSS_REPORT_DAYS = 28;

export type LossSummary = {
  productionLossRate: number;
  productionLossCents: number;
  salesLossRate: number;
  salesLossCents: number;
  totalLossCents: number;
};

export type CustomerLoss = { customerId: string; salesLossRate: number; salesLossCents: number };

export type DailyLoss = {
  deliveryDate: IsoDate;
  productionLossCents: number;
  salesLossCents: number;
};

export function recordsInLossReport(
  history: readonly DeliveryRecord[],
  productionDate: IsoDate,
): DeliveryRecord[] {
  const lastDate = previousProductionDate(productionDate);
  const firstDate = addDays(lastDate, 1 - LOSS_REPORT_DAYS);
  return history.filter(({ deliveryDate }) => deliveryDate >= firstDate && deliveryDate <= lastDate);
}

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
  return deliveryDates.map((deliveryDate) => {
    const { productionLossCents, salesLossCents } = summarizeLosses(
      records.filter((record) => record.deliveryDate === deliveryDate),
    );
    return { deliveryDate, productionLossCents, salesLossCents };
  });
}
