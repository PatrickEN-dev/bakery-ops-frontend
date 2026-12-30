import {
  addDays,
  coveredDeliveries,
  isHoliday,
  previousSameWeekdays,
  previousProductionDate,
  type IsoDate,
} from "./calendar";
import type { Product } from "./catalog";
import { soldUnits, type DeliveryRecord } from "./history";
import type { ProductQuantity } from "./production-run";

export const PLANNED_DELIVERY_DAYS = 7;
const HISTORY_WEEKS = 7;
const OCCURRENCES_IN_AVERAGE = 4;

export type PlanAdjustment = ProductQuantity & { deliveryDate: IsoDate };

export type SalesOccurrence = { deliveryDate: IsoDate; units: number };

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
  history: readonly DeliveryRecord[];
  adjustments: readonly PlanAdjustment[];
};

export function plannedKey({ deliveryDate, productId }: Pick<PlanAdjustment, "deliveryDate" | "productId">): string {
  return `${deliveryDate}/${productId}`;
}

export function lastSalesOnSameWeekday(
  history: readonly DeliveryRecord[],
  productId: string,
  deliveryDate: IsoDate,
): SalesOccurrence[] {
  return previousSameWeekdays(deliveryDate, HISTORY_WEEKS)
    .filter((date) => !isHoliday(date))
    .flatMap((date) =>
      history
        .filter((record) => record.deliveryDate === date && record.productId === productId)
        .map((record) => ({ deliveryDate: date, units: soldUnits(record) })),
    )
    .slice(0, OCCURRENCES_IN_AVERAGE);
}

export function averageUnits(occurrences: readonly SalesOccurrence[]): number {
  if (occurrences.length === 0) return 0;
  const total = occurrences.reduce((sum, { units }) => sum + units, 0);
  return Math.round(total / occurrences.length);
}

export function plannedDeliveryDates(productionDate: IsoDate): IsoDate[] {
  const currentRunDeliveries = coveredDeliveries(productionDate).length;
  return Array.from({ length: PLANNED_DELIVERY_DAYS - currentRunDeliveries }, (_, index) =>
    addDays(productionDate, currentRunDeliveries + index + 1),
  );
}

export function planDeliveriesAfterRun(input: PlanInput): PlannedDelivery[] {
  const { productionDate, products, history, adjustments } = input;
  return plannedDeliveryDates(productionDate).map((deliveryDate) => ({
    deliveryDate,
    productionDate: previousProductionDate(deliveryDate),
    quantities: products.map(({ id: productId }) => {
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
