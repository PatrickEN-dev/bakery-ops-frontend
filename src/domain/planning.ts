import {
  addDays,
  coveredDeliveries,
  isHoliday,
  previousSameWeekdays,
  previousProductionDate,
  type IsoDate,
} from "./calendar";
import { isBread, type Product } from "./catalog";
import { hasAnswer, regularSales, type ReportedDelivery } from "./history";
import type { ProductQuantity } from "./production-run";
import { shareOf } from "./share";

export const PLANNED_DELIVERY_DAYS = 7;
const HISTORY_WEEKS = 7;
export const OCCURRENCES_IN_AVERAGE = 4;

export type PlanAdjustment = ProductQuantity & { deliveryDate: IsoDate };

export type PlannedQuantity = ProductQuantity & {
  suggestedUnits: number;
  isAdjusted: boolean;
};

export type PlannedDelivery = {
  deliveryDate: IsoDate;
  productionDate: IsoDate;
  quantities: PlannedQuantity[];
};

type PlanInput = {
  productionDate: IsoDate;
  products: readonly Product[];
  history: readonly ReportedDelivery[];
  adjustments: readonly PlanAdjustment[];
};

export function plannedKey({ deliveryDate, productId }: Pick<PlanAdjustment, "deliveryDate" | "productId">): string {
  return `${deliveryDate}/${productId}`;
}

export function usualDates(history: readonly ReportedDelivery[], deliveryDate: IsoDate): IsoDate[] {
  return previousSameWeekdays(deliveryDate, HISTORY_WEEKS)
    .filter((date) => !isHoliday(date) && history.some((record) => record.deliveryDate === date))
    .slice(0, OCCURRENCES_IN_AVERAGE);
}

export function lastRecordsOnSameWeekday(
  history: readonly ReportedDelivery[],
  productId: string,
  deliveryDate: IsoDate,
): ReportedDelivery[] {
  const ownRecords = history.filter((record) => record.productId === productId && hasAnswer(record));
  return usualDates(ownRecords, deliveryDate).flatMap((date) =>
    ownRecords.filter((record) => record.deliveryDate === date),
  );
}

export function lastSalesOnSameWeekday(
  history: readonly ReportedDelivery[],
  productId: string,
  deliveryDate: IsoDate,
): number[] {
  const lastRecords = lastRecordsOnSameWeekday(history, productId, deliveryDate);
  const averageOfItsAnswers = (customerId: string) => {
    const answers = lastRecords.flatMap(({ sales }) =>
      sales.flatMap((sale) => (sale.customerId === customerId ? (sale.soldUnits ?? []) : [])),
    );
    return shareOf(
      answers.reduce((sum, units) => sum + units, 0),
      answers.length,
    );
  };
  return lastRecords.map(({ sales }) =>
    sales.reduce((total, { customerId, soldUnits }) => total + (soldUnits ?? averageOfItsAnswers(customerId)), 0),
  );
}

export function averageUnits(sales: readonly number[]): number {
  if (sales.length === 0) return 0;
  const total = sales.reduce((sum, units) => sum + units, 0);
  return Math.round(total / sales.length);
}

export function plannedDeliveryDates(productionDate: IsoDate): IsoDate[] {
  const currentRunDeliveries = coveredDeliveries(productionDate).length;
  return Array.from({ length: PLANNED_DELIVERY_DAYS - currentRunDeliveries }, (_, index) =>
    addDays(productionDate, currentRunDeliveries + index + 1),
  );
}

export function planDeliveriesAfterRun(input: PlanInput): PlannedDelivery[] {
  const { productionDate, products, adjustments } = input;
  const history = regularSales(input.history);
  return plannedDeliveryDates(productionDate).map((deliveryDate) => ({
    deliveryDate,
    productionDate: previousProductionDate(deliveryDate),
    quantities: products.filter(isBread).map(({ id: productId }) => {
      const suggestedUnits = averageUnits(lastSalesOnSameWeekday(history, productId, deliveryDate));
      const adjustment = adjustments.find(
        (candidate) => candidate.deliveryDate === deliveryDate && candidate.productId === productId,
      );
      return {
        productId,
        units: adjustment?.units ?? suggestedUnits,
        suggestedUnits,
        isAdjusted: adjustment !== undefined,
      };
    }),
  }));
}
