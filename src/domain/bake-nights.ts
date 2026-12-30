import { addDays, coveredDeliveries, isSpecialDay, type IsoDate } from "./calendar";
import type { PlannedDelivery } from "./planning";
import { totalUnits, type ProductionRun } from "./production-run";

const CLEAR_DIFFERENCE = 1.15;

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
        isAdjusted: quantities.some(({ units, suggestedUnits }) => units !== suggestedUnits),
      };
    }),
  ];
}

export function deliveryToCheck({ deliveries }: BakeNight): PlannedDelivery | undefined {
  return deliveries.find(
    ({ deliveryDate, quantities }) => isSpecialDay(deliveryDate) && !quantities.some(({ isAdjusted }) => isAdjusted),
  );
}

export function datesWithoutProduction(nights: readonly BakeNight[]): IsoDate[] {
  const productionDates = nights.map(({ productionDate }) => productionDate);
  const [first] = productionDates;
  const last = productionDates.at(-1);
  if (!first || !last) return [];
  const idle: IsoDate[] = [];
  for (let date = first; date < last; date = addDays(date, 1)) {
    if (!productionDates.includes(date)) idle.push(date);
  }
  return idle;
}

export function heaviestNight(nights: readonly BakeNight[]): BakeNight | null {
  const [heaviest, ...others] = nights.toSorted((a, b) => b.units - a.units);
  const lightest = others.at(-1);
  if (!heaviest || !lightest || heaviest.units === 0) return null;
  return heaviest.units >= lightest.units * CLEAR_DIFFERENCE ? heaviest : null;
}
