import { coveredDeliveries, type IsoDate } from "./calendar";
import type { PlannedDelivery } from "./planning";
import { totalUnits, type ProductionRun } from "./production-run";

const CLEAR_LEAD = 1.15;

export type BakeNight = {
  productionDate: IsoDate;
  deliveryDates: IsoDate[];
  units: number;
  deliveries: PlannedDelivery[];
  isAdjusted: boolean;
};

export function bakeNights(run: ProductionRun, plannedDeliveries: readonly PlannedDelivery[]): BakeNight[] {
  const laterDates = [...new Set(plannedDeliveries.map(({ productionDate }) => productionDate))];
  return [
    {
      productionDate: run.productionDate,
      deliveryDates: coveredDeliveries(run.productionDate),
      units: totalUnits(run.orders),
      deliveries: [],
      isAdjusted: false,
    },
    ...laterDates.map((productionDate) => {
      const deliveries = plannedDeliveries.filter((delivery) => delivery.productionDate === productionDate);
      const quantities = deliveries.flatMap((delivery) => delivery.quantities);
      return {
        productionDate,
        deliveryDates: deliveries.map(({ deliveryDate }) => deliveryDate),
        units: totalUnits(quantities),
        deliveries,
        isAdjusted: quantities.some(({ isAdjusted }) => isAdjusted),
      };
    }),
  ];
}

export function heaviestNight(nights: readonly BakeNight[]): BakeNight | null {
  const [heaviest, second] = nights.toSorted((a, b) => b.units - a.units);
  if (!heaviest || !second) return null;
  return heaviest.units >= second.units * CLEAR_LEAD && heaviest.units > 0 ? heaviest : null;
}
