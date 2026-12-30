import { addDays, type IsoDate } from "./calendar";
import { dispatchedUnits, soldUnits, type DeliveryRecord } from "./history";

const LOSS_REPORT_DAYS = 28;

export type LossSummary = {
  producedUnits: number;
  dispatchedUnits: number;
  soldUnits: number;
  productionLossCents: number;
  salesLossCents: number;
};

export type CustomerLoss = {
  customerId: string;
  dispatchedUnits: number;
  soldUnits: number;
  salesLossCents: number;
};

export type DailyLoss = {
  deliveryDate: IsoDate;
  productionLossCents: number;
  salesLossCents: number;
};

export function recordsInLossReport(
  history: readonly DeliveryRecord[],
  productionDate: IsoDate,
): DeliveryRecord[] {
  const firstDate = addDays(productionDate, -LOSS_REPORT_DAYS);
  return history.filter(({ deliveryDate }) => deliveryDate >= firstDate && deliveryDate < productionDate);
}

export function summarizeLosses(records: readonly DeliveryRecord[]): LossSummary {
  const summary: LossSummary = {
    producedUnits: 0,
    dispatchedUnits: 0,
    soldUnits: 0,
    productionLossCents: 0,
    salesLossCents: 0,
  };
  for (const record of records) {
    const dispatched = dispatchedUnits(record);
    const sold = soldUnits(record);
    summary.producedUnits += record.producedUnits;
    summary.dispatchedUnits += dispatched;
    summary.soldUnits += sold;
    summary.productionLossCents += (record.producedUnits - dispatched) * record.unitCostCents;
    summary.salesLossCents += (dispatched - sold) * record.unitCostCents;
  }
  return summary;
}

export function lossesByCustomer(records: readonly DeliveryRecord[]): CustomerLoss[] {
  const losses = new Map<string, CustomerLoss>();
  for (const { sales, unitCostCents } of records) {
    for (const sale of sales) {
      const accumulated = losses.get(sale.customerId);
      losses.set(sale.customerId, {
        customerId: sale.customerId,
        dispatchedUnits: (accumulated?.dispatchedUnits ?? 0) + sale.dispatchedUnits,
        soldUnits: (accumulated?.soldUnits ?? 0) + sale.soldUnits,
        salesLossCents:
          (accumulated?.salesLossCents ?? 0) + (sale.dispatchedUnits - sale.soldUnits) * unitCostCents,
      });
    }
  }
  return [...losses.values()];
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

export function lossRate(lostUnits: number, totalUnits: number): number | null {
  return totalUnits > 0 ? lostUnits / totalUnits : null;
}
